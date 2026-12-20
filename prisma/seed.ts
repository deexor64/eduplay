import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { createClient } from "@supabase/supabase-js";
import { developmentTarget, SetupError } from "./dev-target";
import sort from "../src/templates/1-SortItems-tmpl/meta.json";
import fill from "../src/templates/2-FillWords-tmpl/meta.json";
import name from "../src/templates/3-NameItems-tmpl/meta.json";

const templates = [sort, fill, name];
const buckets = ["eduplay-profile-photos", "eduplay-lesson-media"];
const baseFixtures = [
  { id: "admin", role: "ADMIN" },
  { id: "teacher", role: "TEACHER" },
  { id: "demonstrator", role: "DEMONSTRATOR" },
  { id: "pupil-a", grade: 2 },
  { id: "pupil-b", grade: 2 },
  { id: "pupil-c", grade: 4 },
] as const;
const dashboardFixtures = [
  { id: "demo-student", email: "student@example.com", grade: 2 },
  { id: "demo-teacher", email: "teacher@example.com", role: "TEACHER" },
] as const;
const marker = "eduplay-r0";
const dashboardMarker = "eduplay-dashboard";

const emailFor = (id: string) => `${marker}-${id}@example.com`;

let stage = "configuration";

async function seed() {
  if (existsSync(".env")) process.loadEnvFile(".env");
  const project = process.argv.find((arg) => arg.startsWith("--project="))?.slice(10) ?? "";
  const target = developmentTarget(process.env, project);
  const supabase = createClient(target.url, target.key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  stage = "Auth and Storage preflight";
  const users = await supabase.auth.admin.listUsers({ page: 1, perPage: 100 });
  if (users.error) throw users.error;
  const existing = users.data.users;
  const dashboardPassword = process.env.EDUPLAY_DEMO_PASSWORD;
  const people = [
    ...baseFixtures.map((person) => ({
      ...person,
      email: emailFor(person.id),
      fixture: marker,
    })),
    ...dashboardFixtures
      .filter((person) => dashboardPassword || existing.some((user) => user.email === person.email))
      .map((person) => ({ ...person, fixture: dashboardMarker })),
  ];
  const unexpected = existing.some(
    (user) =>
      !people.some(
        (person) => person.email === user.email && person.fixture === user.app_metadata.fixture,
      ),
  );
  if (unexpected) {
    throw new SetupError("Unrelated Auth identities found. Use a dedicated test project.");
  }
  const storage = await supabase.storage.listBuckets();
  if (storage.error) throw storage.error;
  if (storage.data.some((bucket) => bucket.public || !buckets.includes(bucket.name))) {
    throw new SetupError("Unexpected or public storage bucket. Check the test project.");
  }

  if (process.argv.includes("--migrate")) {
    stage = "Prisma migration deployment";
    execFileSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], {
      stdio: "pipe",
      env: process.env,
    });
    console.log("Prisma migrations applied or already current.");
  }
  const db = new PrismaClient();
  try {
    stage = "development schema preflight";
    const [check] = await db.$queryRaw<Array<{ isolated: boolean }>>`
      SELECT current_schema() = 'eduplay_dev'
        AND NOT has_schema_privilege('anon', 'eduplay_dev', 'USAGE')
        AND NOT has_schema_privilege('authenticated', 'eduplay_dev', 'USAGE') AS isolated`;
    if (!check?.isolated) throw new SetupError("Expected a private eduplay_dev schema.");
    const linked = await db.user.findMany({ select: { userID: true, email: true, authId: true } });
    if (
      linked.some(
        (row) =>
          !existing.some(
            (u) => u.id === row.authId && u.id === row.userID && u.email === row.email,
          ),
      )
    ) {
      throw new SetupError("Unexpected application users. Check the test project.");
    }

    stage = "private bucket setup";
    for (const bucket of buckets) {
      if (storage.data.some((b) => b.name === bucket)) continue;
      const { error } = await supabase.storage.createBucket(bucket, {
        public: false,
        allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
        fileSizeLimit: 5 * 1024 * 1024,
      });
      if (error) throw error;
    }

    // A retry may encounter an Auth identity whose profile write failed.
    // Only reuse identities bearing the server-controlled fixture marker.
    for (const person of people) {
      stage = "synthetic identity creation";
      const { email, fixture } = person;
      let user = existing.find((u) => u.email === email);
      if (!user) {
        const result = await supabase.auth.admin.createUser({
          email,
          email_confirm: true,
          password:
            fixture === dashboardMarker ? dashboardPassword : randomBytes(32).toString("base64url"),
          app_metadata: { fixture },
        });
        if (result.error) throw result.error;
        user = result.data.user;
      }
      stage = "profile creation";
      const indexNumber = fixture === dashboardMarker ? person.id : `R0-${person.id}`;
      const profile =
        "role" in person
          ? { teacher: { create: { indexNumber, role: person.role } } }
          : { student: { create: { indexNumber, grade: person.grade } } };
      const row = await db.user.upsert({
        where: { userID: user.id },
        update: {},
        create: {
          userID: user.id,
          authId: user.id,
          email,
          firstName: "Test",
          lastName: person.id,
          ...profile,
        },
        include: { teacher: true, student: true },
      });
      if (
        "role" in person
          ? row.teacher?.role !== person.role || row.student
          : row.student?.grade !== person.grade || row.teacher
      ) {
        throw new SetupError("A linked fixture profile differs from its expected role or grade.");
      }
    }
    stage = "template sync";
    for (const template of templates) {
      await db.template.upsert({
        where: { templateCode: template.templateCode },
        create: template,
        update: {},
      });
    }
    console.log(
      `Verified ${people.length} accounts and profiles, ${templates.length} templates, ${buckets.length} private buckets.`,
    );
  } finally {
    await db.$disconnect();
  }
}

seed().catch((error: unknown) => {
  // SDK and migration errors may include credentials or identities.
  const reason =
    error instanceof SetupError ? error.message : "Check the target settings and connection.";
  console.error(`Setup stopped during ${stage}. ${reason}`);
  process.exitCode = 1;
});
