import { prisma } from "@/lib/prisma";
import type { Actor } from "@/lib/utils/userPermissionCheck";
import { eligibleActivity } from "../activities/eligibility";
import { lessonRefs, mediaKey } from "./references";

/** An attempt contains client-supplied JSON. Authorize images against the original lesson. */
export async function readableObject(actor: Actor, reference: string, recordID: string | null) {
  const photo = mediaKey(reference, "profile", actor.authId);
  if (photo) {
    const owner = await prisma.user.findUnique({
      where: { userID: actor.uid, displayPicUrl: reference },
      select: { userID: true },
    });
    return owner ? { category: "profile" as const, key: photo } : null;
  }

  const key = mediaKey(reference, "lesson");
  if (!key || !recordID) return null;
  const lesson = await prisma.activity.findFirst({
    where:
      actor.userType === "TEACHER"
        ? { activityID: recordID }
        : {
            OR: [
              { activityID: recordID, ...eligibleActivity(actor) },
              { progress: { some: { progressID: recordID, progressFor: actor.studentID } } },
            ],
          },
    select: { activityData: true },
  });
  if (!lesson || !lessonRefs(lesson.activityData).includes(reference)) return null;
  return { category: "lesson" as const, key };
}
