import type { Prisma } from "@prisma/client";
import * as XLSX from "xlsx";
import parseExcel from "@/lib/utils/parseExcel";
import createProgressService from "@/services/progress/createProgressService";
import userPermissionCheck from "@/lib/utils/userPermissionCheck";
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
      revision: 1,
      answers:
        activityID === low
          ? ["t1", "t2", "t1", "t2"].map((value, index) => ({ itemID: "i" + (index + 1), value }))
          : [{ itemID: "i1", value: "green" }],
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

  const fixtures = [
    {
      template: fill,
      content: {
        paragraph: "[[[fox]]] and [[[dog]]] met [[[fox]]] and [[[hen]]].",
        options: ["fox", "dog", "hen", "cat"],
        used: [],
      },
      values: [" FOX ", "dog", "fox", "cat"],
    },
    {
      template: name,
      content: {
        items: ["green", "blue", "green", "red"].map((value) => ({
          image: lesson.reference,
          name: value,
        })),
        showAnswerList: false,
      },
      values: [" GREEN ", "blue", "green", "yellow"],
    },
    {
      template: sort,
      content: {
        baskets: sort.sampleActivity.activityData.baskets,
        box: [
          ...sort.sampleActivity.activityData.box.slice(0, 3),
          sort.sampleActivity.activityData.box[0],
        ],
      },
      values: ["t1", "t1", "t2", "t2"],
    },
  ];

  for (const { template, content, values } of fixtures) {
    const { templateCode, title, instructions } = template.sampleActivity;
    stage = "V5 " + templateCode;
    const options = { grade: "2", isScored: true, difficulty: "EASY", subject: "COMMON" };
    const form = {
      templateCode,
      title,
      section: batch,
      instructions,
      activityData: content,
      options,
    };
    await request(teacher.token, "activities", 400, {
      ...form,
      activityData: { paragraph: "No blanks", options: ["cat"] },
    });
    const practice = await request(teacher.token, "activities", 200, {
      ...form,
      options: { ...options, isScored: false },
    });
    await updateActivityStatus(practice.data, "PUBLISHED", admin.token);
    const attempt = await request(teacher.token, "activities", 200, form);
    const activityID = attempt.data;
    const preview = await request(teacher.token, "activities/" + activityID + "?preview=true", 200);
    assert.equal(preview.data.practiceKey.length, 4);
    await updateActivityStatus(activityID, "PUBLISHED", admin.token);
    const detail = await request(first.token, "activities/" + activityID, 200);
    const { revision, activityData } = detail.data;
    assert.equal(detail.data.practiceKey, undefined);
    assert.doesNotMatch(
      JSON.stringify(activityData),
      /\[\[\[|"key"|"paragraph"|"basket"|"label"|"name":|green|lesson\//,
    );
    if (template === name) {
      assert.deepEqual(activityData.options, []);
      await request(first.token, "media?reference=picture/i1&record=" + activityID, 200);
    }
    const answers = values.map((value, index) => ({
      itemID: (template === fill ? "b" : "i") + (index + 1),
      value,
    }));
    const body = { revision, activityID, answers };
    const send = (data: unknown, status: number) => request(first.token, "progress", status, data);
    await send({ ...body, score: { baseScore: 100 } }, 400);
    await send({ ...body, activityID: practice.data }, 409);
    await send({ ...body, answers: answers.slice(1) }, 409);
    await send({ ...body, answers: [answers[1], ...answers.slice(1)] }, 409);
    await send(
      { ...body, answers: [{ itemID: "extra", value: "test" }, ...answers.slice(1)] },
      409,
    );
    await request(teacher.token, "progress", 401, body);
    stage = "V6 " + templateCode;
    const changed = await prisma.activity.update({
      where: { activityID },
      data: { instructions: "Read carefully" },
    });
    assert.equal(changed.revision, revision + 1);
    await send(body, 409);
    assert.equal(
      await prisma.progress.count({ where: { progressOf: { in: [activityID, practice.data] } } }),
      0,
    );
    body.revision = changed.revision;
    // Force rollback after the real insert and before commit. The HTTP server
    // runs in a separate process and sees only committed progress.
    const actor = await userPermissionCheck(first.token, ["STUDENT"], []);
    assert.ok(actor.status && actor.data.userType === "STUDENT");
    const transaction = prisma.$transaction;
    try {
      Reflect.set(
        prisma,
        "$transaction",
        (work: (tx: Prisma.TransactionClient) => Promise<unknown>) =>
          transaction.bind(prisma)(async (tx) => {
            await work(tx);
            assert.equal(await tx.progress.count({ where: { progressOf: activityID } }), 1);
            throw Error("Simulated write failure");
          }),
      );
      await assert.rejects(
        createProgressService({ ...body, userPermissions: actor.data }),
        /Simulated write failure/,
      );
    } finally {
      Reflect.set(prisma, "$transaction", transaction);
    }
    assert.equal(await prisma.progress.count({ where: { progressOf: activityID } }), 0);
    const submissions = await Promise.all(Array.from({ length: 6 }, () => send(body, 200)));
    const saved = submissions[0].data;
    assert.equal(saved.score.baseScore, 75);
    assert.equal(saved.score.maxScore, 100);
    for (const result of submissions) assert.deepEqual(result.data, saved);
    assert.deepEqual((await send({ ...body, answers: [...answers].reverse() }, 200)).data, saved);
    await send(
      {
        ...body,
        answers: [
          { ...answers[0], value: template === sort ? "t2" : "changed" },
          ...answers.slice(1),
        ],
      },
      409,
    );
    assert.equal(await prisma.progress.count({ where: { progressOf: activityID } }), 1);
    stage = "V7 " + templateCode;
    const legacy = await prisma.activity.create({
      data: {
        title,
        section: batch,
        instructions,
        activityData: content,
        templateCode,
        isScored: true,
        createdBy: changed.createdBy,
        status: "PUBLISHED",
      },
    });
    const legacyData =
      template === fill
        ? { ...content, used: values }
        : template === name
          ? { ...content, answers: values }
          : {
              box: [],
              baskets: sort.sampleActivity.activityData.baskets.map(({ basket }, index) => ({
                basket,
                items: sort.sampleActivity.activityData.box.slice(index * 2, index * 2 + 2),
              })),
            };
    const old = await prisma.progress.create({
      data: {
        progressFor: review.progressFor,
        progressOf: legacy.activityID,
        baseScore: 17,
        maxScore: 50,
        summery: "Historical",
        data: legacyData,
      },
    });
    const original = await prisma.template.findUniqueOrThrow({ where: { templateCode } });
    await prisma.template.update({
      where: { templateCode },
      data: {
        sampleActivity: { changed: true },
        title: "Changed " + templateCode,
        description: "Old",
        templateType: "Old",
      },
    });
    try {
      const savedRow = await prisma.progress.findUniqueOrThrow({
        where: { progressID: saved.progressID },
      });
      for (let pass = 0; pass < 2; pass++) {
        await syncTemplates(admin.token);
        assert.deepEqual(await prisma.template.findUnique({ where: { templateCode } }), original);
        assert.deepEqual(await prisma.activity.findUnique({ where: { activityID } }), changed);
        assert.deepEqual(
          await prisma.progress.findUnique({ where: { progressID: saved.progressID } }),
          savedRow,
        );
        assert.deepEqual(
          await prisma.activity.findUnique({ where: { activityID: legacy.activityID } }),
          legacy,
        );
      }
      await prisma.activity.update({
        where: { activityID },
        data: { title: "Edited", activityData: {}, status: "UNPUBLISHED" },
      });
      const current = await request(first.token, "progress/" + saved.progressID, 200);
      assert.deepEqual(current.data.answers, answers);
      assert.deepEqual(current.data.score, saved.score);
      assert.deepEqual(current.data.feedback, saved.feedback);
      assert.equal(current.data.activity.title, title);
      assert.equal(current.data.activity.revision, changed.revision);
      if (template === name) {
        await request(first.token, media + saved.progressID, 200);
        await request(second.token, media + saved.progressID, 404);
      }
      const historical = await request(first.token, "progress/" + old.progressID, 200);
      assert.deepEqual(historical.data.score, {
        baseScore: 17,
        maxScore: 50,
        summary: "Historical",
      });
      assert.equal(historical.data.legacy, true);
      assert.equal(historical.data.answers.length, 4);
      await send({ ...body, activityID: legacy.activityID, revision: 1 }, 409);
      assert.deepEqual(
        await prisma.progress.findUnique({ where: { progressID: old.progressID } }),
        old,
      );
    } finally {
      await prisma.template.update({
        where: { templateCode },
        data: {
          title: original.title,
          description: original.description,
          templateType: original.templateType,
          sampleActivity: original.sampleActivity!,
        },
      });
    }
  }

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
  stage = "V4 Excel import";
  const records = ["a", "b"].map((prefix) => ({
    ...row,
    grade: "2",
    indexNumber: prefix + batch,
    email: prefix + row.email,
  }));
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(records), "Pupils");
  const workbookBytes = XLSX.write(book, { type: "array", bookType: "xlsx" });
  const rows = await parseExcel(new File([workbookBytes], "synthetic.xlsx"));
  assert.deepEqual(rows, records);
  const register = "register?userRegisterType=STUDENT";
  await request(admin.token, register, 401, [rows[0], rows[0]]);
  const imported = await request(admin.token, register, 200, rows);
  assert.doesNotMatch(imported.data, /password|token|https?:|@/i);
  assert.equal(
    await prisma.student.count({
      where: { indexNumber: { in: records.map((record) => record.indexNumber) } },
    }),
    2,
  );
  stage = "V8 completion and staff pagination";
  const author = await prisma.teacher.findUniqueOrThrow({ where: { userID: teacher.uid } });
  const section = randomUUID();
  const examples = await Promise.all(
    ["A", "B", "C"].map((title, index) =>
      prisma.activity.create({
        data: {
          instructions: fill.sampleActivity.instructions,
          activityData: fill.sampleActivity.activityData,
          templateCode: fill.templateCode,
          section,
          title,
          createdBy: author.teacherID,
          status: "PUBLISHED",
          subject: "ENGLISH",
          difficulty: "EASY",
          grade: 2,
          isScored: true,
          createdAt: new Date(3000 - index * 1000),
        },
      }),
    ),
  );
  const [a, b, c] = examples;
  async function record(
    progressFor: string,
    progressOf: string,
    baseScore: number,
    maxScore: number,
    createdAt: Date,
  ) {
    return prisma.progress.create({
      data: {
        progressFor,
        progressOf,
        baseScore,
        maxScore,
        createdAt,
        summery: "Fixture",
        data: {},
      },
    });
  }
  const own = await record(review.progressFor, c.activityID, 75, 100, new Date());
  const other = await record(
    secondProfile.studentID,
    a.activityID,
    75,
    100,
    new Date(Date.now() - 1000),
  );
  const path = "activities?limit=2&section=" + section;
  const completed = (await request(first.token, path + "&page=1&completed=Completed", 200)).data;
  assert.equal(completed.total, 1);
  assert.equal(completed.activities.length, 1);
  assert.equal(completed.activities[0].progressID, own.progressID);
  assert.equal(completed.activities[0].title, "C");
  assert.equal(completed.activities[0].newActivity, false);
  const incomplete = (await request(first.token, path + "&page=1&completed=Not%20Completed", 200))
    .data;
  assert.equal(incomplete.total, 2);
  assert.deepEqual(
    incomplete.activities.map((item: { title: string }) => item.title),
    ["A", "B"],
  );
  assert.ok(
    incomplete.activities.every((item: object) => !("progressID" in item || "status" in item)),
  );
  const secondPage = (await request(first.token, path + "&page=2", 200)).data;
  assert.equal(secondPage.total, 3);
  assert.deepEqual(secondPage.activities, completed.activities);
  const staffPage = (await request(teacher.token, path + "&page=2&status=PUBLISHED", 200)).data;
  assert.equal(staffPage.total, 3);
  assert.equal(staffPage.activities[0].status, "PUBLISHED");
  assert.ok(!("progressID" in staffPage.activities[0]));

  stage = "V9 submission order and weighted dashboard";
  await record(secondProfile.studentID, b.activityID, 25, 50, new Date());
  await prisma.activity.update({
    where: { activityID: a.activityID },
    data: { instructions: "Edited later" },
  });
  const dashboard = (await request(second.token, "progress", 200)).data;
  assert.equal(dashboard.recent[0].title, "B");
  assert.equal(dashboard.recent[1].title, "A");
  assert.equal(dashboard.totalCompleted, summary.data.totalCompleted + 2);
  if (summary.data.totalCompleted === 0) {
    assert.equal(summary.data.averageScore, 0);
    assert.deepEqual(summary.data.recent, []);
    assert.equal(dashboard.averageScore, 67);
    assert.deepEqual(dashboard.subjectStats, [{ subject: "ENGLISH", score: 67 }]);
  }
  assert.deepEqual(
    await prisma.progress.findUnique({ where: { progressID: other.progressID } }),
    other,
  );

  stage = "V2 logout";
  await second.client.auth.signOut({ scope: "local" });
  await request(second.token, "session", 401);
  console.log("V1–V9 local service and HTTP scenarios passed.");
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
