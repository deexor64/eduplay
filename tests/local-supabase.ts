import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { developmentTarget } from "../prisma/dev-target";
import { prisma } from "@/lib/prisma";
import { GET as getSession } from "@/app/api/session/route";
import { supabaseServer } from "@/lib/supabaseServer";
import { syncTemplates } from "@/actions/templates/syncTemplates";
import { updateActivityStatus } from "@/actions/activity/updateActivityStatus";
import { updateUserInfo } from "@/actions/user/updateUserInfo";
import { updateUserStatus } from "@/actions/user/updateUserStatus";
import { updateStudentInfo } from "@/actions/student/updateStudentInfo";
import { markNotificationAsRead } from "@/actions/notification/markNotificationAsRead";
import registerService from "@/services/register/registerService";
import sort from "@/templates/1-SortItems-tmpl/meta.json";
import fill from "@/templates/2-FillWords-tmpl/meta.json";
import name from "@/templates/3-NameItems-tmpl/meta.json";

const origin = "http://127.0.0.1:3711";
const batch = randomUUID();
let stage = "local target preflight";

/** Generate sessions without retaining fixture passwords or emailing anybody. */
async function signIn(id: string) {
  const email = "eduplay-r0-" + id + "@example.com";
  const fixture = await prisma.user.findUniqueOrThrow({ where: { email } });
  if (!fixture.authId || fixture.authId !== fixture.userID) throw new Error();
  const admin = supabaseServer().auth.admin;
  const link = await admin.generateLink({ type: "magiclink", email });
  if (link.error || link.data.user.app_metadata.fixture !== "eduplay-r0") throw new Error();
  const client = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
  const verification = await client.auth.verifyOtp({
    token_hash: link.data.properties.hashed_token,
    type: "email",
  });
  if (!verification.data.session) throw new Error();
  return { token: verification.data.session.access_token, uid: link.data.user.id, client };
}

async function request(token: string, path: string, expected: number, body?: unknown) {
  const image = body instanceof Blob;
  const response = await fetch(origin + "/api/" + path, {
    redirect: "error",
    method: body ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": image ? body.type : "application/json",
    },
    body: image ? body : JSON.stringify(body),
  });
  assert.equal(response.status, expected);
  if (response.headers.get("content-type")?.includes("json")) return response.json();
  return null;
}

async function run() {
  developmentTarget(process.env, "local");
  assert.equal(process.env.NEXT_PUBLIC_SITE_URL, origin);
  const admin = await signIn("admin");
  const teacher = await signIn("teacher");
  const demo = await signIn("demonstrator");
  const first = await signIn("pupil-a");
  const second = await signIn("pupil-b");

  stage = "V1 samples and sync";
  const before = await prisma.progress.count();
  await syncTemplates(admin.token);
  await syncTemplates(admin.token);
  assert.equal(await prisma.template.count(), 3);
  for (const template of [sort, fill, name]) {
    await request(demo.token, "templates/sample?templateCode=" + template.templateCode, 200);
    await request(admin.token, "templates/sample?templateCode=" + template.templateCode, 200);
  }
  await assert.rejects(syncTemplates(teacher.token));
  await request(demo.token, "activities?page=1&limit=10", 401);
  await request(teacher.token, "users?userListType=STUDENT&page=1&limit=10", 401);
  await request(admin.token, "users?userListType=STUDENT&page=1&limit=10", 200);

  stage = "V2 temporary database outage";
  const query = prisma.$queryRaw;
  try {
    Reflect.set(prisma, "$queryRaw", () => {
      throw new Error("Simulated database outage");
    });
    const response = await getSession(
      new Request(origin + "/api/session", { headers: { Authorization: "Bearer " + first.token } }),
    );
    assert.equal(response.status, 503);
    assert.doesNotMatch(await response.text(), /Simulated|Bearer|@/);
  } finally {
    Reflect.set(prisma, "$queryRaw", query);
  }

  stage = "V2 status and session";
  await request("invalid", "session", 401);
  await updateUserStatus(second.uid, "SUSPENDED", admin.token);
  try {
    await request(second.token, "profile", 401);
    await assert.rejects(updateStudentInfo({ firstName: "Denied" }, second.token));
    await updateUserStatus(second.uid, "DELETED", admin.token);
    await request(second.token, "session", 401);
  } finally {
    await updateUserStatus(second.uid, "ACTIVE", admin.token);
  }
  await request(second.token, "session", 200);

  await updateUserInfo(teacher.uid, "TEACHER", { role: "DEMONSTRATOR" }, admin.token);
  try {
    await request(teacher.token, "activities?page=1&limit=10", 401);
  } finally {
    await updateUserInfo(teacher.uid, "TEACHER", { role: "TEACHER" }, admin.token);
  }

  stage = "V2 inconsistent profiles";
  const email = "unlinked-" + batch + "@example.com";
  const provider = supabaseServer().auth.admin;
  const created = await provider.createUser({
    email,
    email_confirm: true,
    user_metadata: { role: "ADMIN" },
  });
  if (created.error) throw created.error;
  const link = await provider.generateLink({ type: "magiclink", email });
  if (link.error) throw link.error;
  const client = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
  const verification = await client.auth.verifyOtp({
    token_hash: link.data.properties.hashed_token,
    type: "email",
  });
  if (!verification.data.session) throw new Error();
  const unlinked = verification.data.session.access_token;
  await request(unlinked, "session", 401);
  const account = await prisma.user.create({
    data: {
      firstName: "Test",
      lastName: "Unlinked",
      email,
      authId: created.data.user.id,
    },
  });
  await request(unlinked, "session", 401);
  const profile = { userID: account.userID, indexNumber: "invalid-" + batch };
  await prisma.student.create({ data: { ...profile, grade: 2 } });
  await assert.rejects(syncTemplates(unlinked));
  await prisma.teacher.create({ data: { ...profile, role: "ADMIN" } });
  await request(unlinked, "session", 401);
  await assert.rejects(syncTemplates(unlinked));

  stage = "V4 private uploads";
  const bytes = await sharp({ create: { width: 4, height: 4, channels: 3, background: "green" } })
    .png()
    .toBuffer();
  const picture = new Blob([new Uint8Array(bytes)], { type: "image/png" });
  await request(first.token, "media?category=lesson", 403, picture);
  await request(
    first.token,
    "media?category=profile",
    415,
    new Blob(["invalid"], { type: "image/png" }),
  );
  const photo = await request(first.token, "media?category=profile", 200, picture);
  await updateStudentInfo({ displayPicUrl: photo.reference }, first.token);
  await request(first.token, "media?reference=" + photo.reference, 200);
  await request(second.token, "media?reference=" + photo.reference, 404);
  await assert.rejects(updateStudentInfo({ displayPicUrl: photo.reference }, second.token));
  const lesson = await request(teacher.token, "media?category=lesson", 200, picture);

  stage = "V1 preview and V2 publication";
  const lessons: string[] = [];
  for (const [index, template] of [sort, name, fill].entries()) {
    const { templateCode, title, instructions, activityData } = template.sampleActivity;
    const created = await request(teacher.token, "activities", 200, {
      templateCode,
      title,
      section: batch,
      instructions,
      activityData:
        template === name
          ? { ...activityData, items: [{ image: lesson.reference, name: "green" }] }
          : activityData,
      options: {
        grade: String([1, 2, 4][index]),
        isScored: true,
        difficulty: "EASY",
        subject: "COMMON",
      },
    });
    const id = created.data;
    lessons.push(id);
    await request(admin.token, "activities/" + id + "?preview=true", 200);
    await request(admin.token, "activities/" + id, 401);
    await request(first.token, "activities/" + id, 404);
    await request(first.token, "activities/" + id + "?preview=true", 401);
    await assert.rejects(updateActivityStatus(id, "PUBLISHED", teacher.token));
    await updateActivityStatus(id, "PUBLISHED", admin.token);
  }
  assert.equal(await prisma.progress.count(), before);

  stage = "V3 eligibility and withdrawal";
  const list = await request(first.token, "activities?page=1&limit=10&section=" + batch, 200);
  assert.equal(list.data.total, 2);
  const [low, middle, high] = lessons;
  for (const id of [low, middle]) await request(first.token, "activities/" + id, 200);
  await request(first.token, "activities/" + high, 404);
  const media = "media?reference=" + lesson.reference + "&record=";
  await request(first.token, media + middle, 200);
  function submit(activityID: string, expected: number) {
    return request(first.token, "progress", expected, {
      activityID,
      score: { baseScore: 1, maxScore: 2, summery: "Fixture" },
      data: { answers: [] },
    });
  }
  await submit(high, 409);
  const practice = await prisma.activity.create({
    data: {
      title: "Practice",
      instructions: "Try",
      section: batch,
      templateCode: fill.templateCode,
      activityData: fill.sampleActivity.activityData,
      status: "PUBLISHED",
      isScored: false,
      createdBy: (await prisma.teacher.findUniqueOrThrow({ where: { userID: teacher.uid } }))
        .teacherID,
    },
  });
  await submit(practice.activityID, 409);
  await updateActivityStatus(low, "UNPUBLISHED", admin.token);
  await submit(low, 409);
  await updateActivityStatus(low, "PUBLISHED", admin.token);
  await submit(low, 200);
  await submit(middle, 200);
  await updateActivityStatus(middle, "UNPUBLISHED", admin.token);
  const review = await prisma.progress.findFirstOrThrow({ where: { progressOf: middle } });
  await request(first.token, "progress/" + review.progressID, 200);
  await request(second.token, "progress/" + review.progressID, 404);
  await request(first.token, media + middle, 404);
  await request(first.token, media + review.progressID, 200);
  await request(second.token, media + review.progressID, 404);
  await request(second.token, "profile?userID=" + first.uid, 401);
  await request(second.token, "progress?studentID=" + review.progressFor, 401);
  const summary = await request(second.token, "progress", 200);
  const secondProfile = await prisma.student.findUniqueOrThrow({ where: { userID: second.uid } });
  assert.equal(
    summary.data.totalCompleted,
    await prisma.progress.count({ where: { progressFor: secondProfile.studentID } }),
  );
  const notice = await prisma.notification.create({
    data: { type: "INFO", title: "Test", message: "Test", forStudent: review.progressFor },
  });
  const inbox = await request(second.token, "notifications", 200);
  assert.ok(
    !inbox.data.notifications.some(
      (item: { notificationID: string }) => item.notificationID === notice.notificationID,
    ),
  );
  await assert.rejects(markNotificationAsRead(notice.notificationID, second.token));
  await markNotificationAsRead(notice.notificationID, first.token);
  assert.equal(await prisma.progress.count(), before + 2);

  stage = "V4 registration retry";
  const row = {
    firstName: "Test",
    lastName: "Fixture",
    email: batch + "@example.com",
    indexNumber: batch,
    grade: 2,
  };
  const rejected = await registerService([row, { ...row, indexNumber: "other-" + batch, email }]);
  assert.equal(rejected.status, false);
  assert.equal(await prisma.user.count({ where: { email: row.email } }), 0);
  const create = prisma.user.create;
  try {
    Reflect.set(prisma.user, "create", () => {
      throw new Error("Simulated database failure");
    });
    assert.equal((await registerService([row])).status, false);
  } finally {
    Reflect.set(prisma.user, "create", create);
  }
  const orphan = await prisma.$queryRaw<
    { id: string }[]
  >`SELECT id FROM auth.users WHERE email = ${row.email}`;
  assert.equal(orphan.length, 1);
  assert.equal(await prisma.user.count({ where: { email: row.email } }), 0);
  const result = await registerService([row]);
  assert.ok(result.status);
  assert.doesNotMatch(result.data, /password|token|https?:|@/i);
  assert.ok((await registerService([row])).status);
  assert.equal(await prisma.user.count({ where: { authId: orphan[0].id } }), 1);
  stage = "V2 logout";
  await second.client.auth.signOut({ scope: "local" });
  await request(second.token, "session", 401);
  console.log("V1–V4 local service and HTTP scenarios passed.");
}

run()
  .catch((error) => {
    // Errors from Auth and Prisma may contain credentials or personal information.
    console.error("Local checks stopped during", stage, error.name, error.code);
    if (error instanceof assert.AssertionError)
      console.error(error.stack?.split("\n").find((line) => line.includes("local-supabase.ts:")));
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
