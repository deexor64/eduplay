import { prisma } from "@/lib/prisma";
import type { Actor } from "@/lib/utils/userPermissionCheck";
import { eligibleActivity } from "../activities/eligibility";
import { images, readExercise } from "../assessment/contracts";
import { readSnapshot } from "../assessment/review";
import { lessonRefs, mediaKey, validImage } from "./references";

/** Only a server-written snapshot can grant access independently of the current lesson. */
export async function readableObject(actor: Actor, reference: string, recordID: string | null) {
  const photo = mediaKey(reference, "profile", actor.authId);
  if (photo) {
    const owner = await prisma.user.findUnique({
      where: { userID: actor.uid, displayPicUrl: reference },
      select: { userID: true },
    });
    return owner ? { category: "profile" as const, key: photo } : null;
  }

  if (!recordID) return null;
  const lesson = await prisma.activity.findFirst({
    where: {
      activityID: recordID,
      ...(actor.userType === "STUDENT" ? eligibleActivity(actor) : {}),
    },
    select: { templateCode: true, activityData: true },
  });
  if (lesson && reference.startsWith("picture/")) {
    const prompt = readExercise(lesson.templateCode, lesson.activityData)?.prompt;
    if (!prompt || prompt.kind === "fill") return null;
    const item = prompt.items.find((entry) => "picture/" + entry.itemID === reference);
    if (!item) return null;
    const image = "image" in item ? item.image : item.type === "image" ? item.value : "";
    if (!validImage(image)) return null;
    if (image.startsWith("/templates/")) return { category: "bundled" as const, path: image };
    reference = image;
  }
  const key = mediaKey(reference, "lesson");
  if (!key) return null;
  const object = { category: "lesson" as const, key };
  if (lesson) return lessonRefs(lesson.activityData).includes(reference) ? object : null;
  if (actor.userType !== "STUDENT") return null;
  const review = await prisma.progress.findUnique({
    where: { progressID: recordID, progressFor: actor.studentID },
    select: { schemaVersion: true, data: true, activity: { select: { activityData: true } } },
  });
  if (!review) return null;
  if (review.schemaVersion === null)
    return lessonRefs(review.activity.activityData).includes(reference) ? object : null;
  const saved = review.schemaVersion === 1 ? readSnapshot(review.data) : null;
  return saved && images(saved.activity.activityData).includes(reference) ? object : null;
}
