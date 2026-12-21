import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { supabaseServer } from "@/lib/supabaseServer";
import { buckets, lessonRefs, mediaKey } from "@/services/media/references";
import { developmentTarget } from "../prisma/dev-target";

const tables = [
  'eduplay_dev."User"',
  'eduplay_dev."Teacher"',
  'eduplay_dev."Student"',
  'eduplay_dev."Template"',
  'eduplay_dev."Activity"',
  'eduplay_dev."Progress"',
  'eduplay_dev."Notification"',
  'eduplay_dev."NotificationRead"',
  "auth.users",
  "auth.identities",
] as const;

let stage = "local preflight";

/** Hash the full rows in a stable order, including timestamps below JS millisecond precision. */
async function databaseState() {
  const manifest = [];
  for (const table of tables) {
    stage = table;
    // Only fixed identifiers from the list above may enter the query.
    const [result] = await prisma.$queryRaw<{ count: number; digest: string }[]>`
      SELECT count(*)::int, encode(sha256(convert_to(
        jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t))::text, 'UTF8')), 'hex') AS digest
      FROM ${Prisma.raw(table)} t`;
    assert.ok(result.count > 0);
    manifest.push({ table, ...result });
    console.log(table, result.count);
  }

  stage = "permissions and relationships";
  const [checks] = await prisma.$queryRaw<{ valid: boolean }[]>`
    SELECT current_schema() = 'eduplay_dev'
      AND NOT has_schema_privilege('anon', 'eduplay_dev', 'USAGE')
      AND NOT has_schema_privilege('authenticated', 'eduplay_dev', 'USAGE')
      AND (SELECT count(*) FROM pg_tables WHERE schemaname = 'eduplay_dev'
           AND tablename <> '_prisma_migrations' AND rowsecurity) = 8
      AND (SELECT count(*) FROM pg_constraint WHERE connamespace = 'eduplay_dev'::regnamespace
           AND contype = 'f' AND convalidated) = 10
      AND NOT EXISTS (
        SELECT FROM "User" u FULL JOIN auth.users a ON a.id = u."authId"
        WHERE u.email IS DISTINCT FROM a.email OR a.id IS NULL OR u."userID" IS NULL
      )
      AND NOT EXISTS (
        SELECT FROM auth.users a LEFT JOIN auth.identities i ON i.user_id = a.id
        GROUP BY a.id HAVING count(i.id) <> 1
      ) AS valid`;
  assert.ok(checks.valid);
  return manifest;
}

/** Derive the expected keys from saved work, independently of the Storage inventory. */
async function references() {
  const photos = await prisma.user.findMany({ select: { displayPicUrl: true, authId: true } });
  const profile = photos.flatMap(({ displayPicUrl, authId }) => {
    if (displayPicUrl === "/images/avatar.png") return [];
    assert.ok(authId);
    const key = mediaKey(displayPicUrl, "profile", authId);
    assert.ok(key);
    return [key];
  });
  const lessons = await prisma.activity.findMany({ select: { activityData: true } });
  const attempts = await prisma.progress.findMany({ select: { data: true } });
  const templates = await prisma.template.findMany({ select: { sampleActivity: true } });
  const saved = lessonRefs(attempts);
  assert.ok(saved.length);
  const lesson = lessonRefs([lessons, attempts, templates]).map((reference) => {
    const key = mediaKey(reference, "lesson");
    assert.ok(key);
    return key;
  });
  return { profile: [...new Set(profile)].sort(), lesson: [...new Set(lesson)].sort() };
}

async function run() {
  developmentTarget(process.env, "local");
  const [mode, directory] = process.argv.slice(2);
  assert.ok(directory && (mode === "capture" || mode === "restore"));
  const file = join(directory, "manifest.json");
  const state = await databaseState();
  if (mode === "restore") {
    stage = "row comparison";
    assert.deepEqual(state, JSON.parse(await readFile(file, "utf8")));
  }

  stage = "media references";
  const keys = await references();
  const storage = supabaseServer().storage;
  const initial = await storage.listBuckets();
  assert.ifError(initial.error);
  assert.equal(initial.data?.length, mode === "capture" ? 2 : 0);
  for (const category of ["profile", "lesson"] as const) {
    stage = category + " storage";
    const bucket = buckets[category];
    const expected = keys[category];
    assert.ok(expected.length);
    const types = ["image/jpeg", "image/png", "image/webp"];
    const limit = 5 * 1024 * 1024;
    if (mode === "restore") {
      const created = await storage.createBucket(bucket, {
        public: false,
        allowedMimeTypes: types,
        fileSizeLimit: limit,
      });
      assert.ifError(created.error);
    }
    const { data } = await storage.getBucket(bucket);
    assert.equal(data?.public, false);
    assert.equal(data.file_size_limit, limit);
    assert.deepEqual(data.allowed_mime_types?.sort(), types);
    const objects = storage.from(bucket);
    for (const key of expected) {
      const path = join(directory, category + "-" + createHash("sha256").update(key).digest("hex"));
      if (mode === "restore") {
        const uploaded = await objects.upload(key, await readFile(path), {
          contentType: "image/webp",
        });
        assert.ifError(uploaded.error);
      }
      const download = await objects.download(key);
      assert.ok(download.data?.size);
      const bytes = Buffer.from(await download.data.arrayBuffer());
      if (mode === "capture") await writeFile(path, bytes, { flag: "wx", mode: 0o600 });
      else assert.deepEqual(bytes, await readFile(path));
    }
    const inventory = await prisma.$queryRaw<{ name: string }[]>`
      SELECT name FROM storage.objects WHERE bucket_id = ${bucket}`;
    assert.deepEqual(inventory.map(({ name }) => name).sort(), expected);
    console.log(category, expected.length);
  }
  if (mode === "capture") await writeFile(file, JSON.stringify(state), { flag: "wx", mode: 0o600 });
  console.log("V11", mode, "passed");
}

run()
  .catch(() => {
    // Assertion details can include private keys, object names or file contents.
    console.error("V11 stopped during", stage);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
