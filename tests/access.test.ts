import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { eligibleActivity } from "@/services/activities/eligibility";
import { mediaKey, profilePhoto } from "@/services/media/references";
import { parseBatch } from "@/validators/register/registerValidator";
import { validateImage } from "@/validators/media/image";
import { audience } from "@/services/notifications/audience";
import { prisma } from "@/lib/prisma";
import getProgressService from "@/services/progress/getProgressService";

const pupil = {
  uid: "legacy-user",
  authId: randomUUID(),
  email: "fixture@example.com",
  userType: "STUDENT" as const,
  studentID: "pupil-a",
  grade: 2,
};

test("pupil policy bounds grade filters and rejects incomplete profiles", () => {
  assert.deepEqual(eligibleActivity(pupil, 4), {
    status: "PUBLISHED",
    grade: { gte: 1, lte: 2, equals: 4 },
  });
  assert.throws(() => eligibleActivity({ ...pupil, studentID: "" }));
  assert.throws(() => eligibleActivity({ ...pupil, grade: 0 }));
  assert.deepEqual(audience(pupil).OR, [
    { forStudent: pupil.studentID, forTeacher: null, group: null },
    { group: "STUDENT", forTeacher: null, forStudent: null },
  ]);
});

test("saved review requires both the requested ID and the current pupil", async (context) => {
  const original = prisma.progress.findUnique;
  context.after(() => {
    Reflect.set(prisma.progress, "findUnique", original);
  });
  Reflect.set(prisma.progress, "findUnique", ({ where }: { where: unknown }) => {
    assert.deepEqual(where, { progressID: "review", progressFor: pupil.studentID });
    return null;
  });
  const response = await getProgressService({ progressID: "review", userPermissions: pupil });
  assert.equal(response.status, false);
});

test("registration rejects duplicates, credentials and mixed profile fields before creating accounts", () => {
  const row = {
    firstName: "Test",
    lastName: "Pupil",
    email: pupil.email,
    indexNumber: "A1",
    grade: "2",
  };
  assert.equal(parseBatch("STUDENT", [row]).status, true);
  for (const extra of [
    { email: pupil.email.toUpperCase(), indexNumber: "A2" },
    { email: "other@example.com", indexNumber: " a1 " },
  ]) {
    assert.equal(parseBatch("STUDENT", [row, { ...row, ...extra }]).status, false);
  }
  for (const extra of [{ password: "forbidden-column" }, { role: "ADMIN" }, { grade: "2x" }]) {
    const result = parseBatch("STUDENT", [{ ...row, ...extra }]);
    assert.equal(result.status, false);
    assert.doesNotMatch(JSON.stringify(result), /forbidden-column/);
  }
});

test("private keys must match the bucket, owner and exact object path", () => {
  const key = pupil.authId + "/" + randomUUID() + ".webp";
  assert.equal(mediaKey("lesson/" + key, "lesson", pupil.authId), key);
  assert.equal(mediaKey("profile/" + key, "lesson"), null);
  assert.equal(mediaKey("lesson/" + key + "/../other", "lesson"), null);
  assert.equal(profilePhoto("profile/" + key, randomUUID()), "/images/avatar.png");
  assert.equal(profilePhoto("https://example.invalid/legacy", pupil.authId), "/images/avatar.png");
});

test("upload validation decodes images and rejects spoofed, corrupt and oversized input", async () => {
  const png = await sharp({ create: { width: 2, height: 2, channels: 3, background: "white" } })
    .png()
    .toBuffer();
  function check(bytes: Uint8Array, mime = "image/png") {
    return validateImage(
      new Request("http://localhost", {
        method: "POST",
        body: new Uint8Array(bytes),
        headers: { "Content-Type": mime },
      }),
    );
  }
  const image = await check(png);
  assert.ok(image);
  assert.equal((await sharp(image).metadata()).format, "webp");
  assert.equal(await check(png, "image/jpeg"), null);
  assert.equal(await check(png, "image/svg+xml"), null);
  assert.equal(await check(png.subarray(0, 12)), null);
  assert.equal(await check(new Uint8Array(5 * 1024 * 1024 + 1)), null);
});
