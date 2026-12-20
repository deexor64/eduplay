import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { Pupil } from "@/lib/utils/userPermissionCheck";
import { eligibleActivity } from "../activities/eligibility";

type Submission = {
  activityID: string;
  userPermissions: Pupil;
  score: { baseScore: number; maxScore: number; summery: string };
  data: Prisma.InputJsonValue;
};

export default async function createProgressService(input: Submission) {
  const { activityID, userPermissions: pupil } = input;
  const policy = eligibleActivity(pupil);
  return prisma.$transaction(async (tx) => {
    // Serialize with publication changes until the attempt is written.
    await tx.$queryRaw`SELECT "activityID" FROM "Activity" WHERE "activityID" = ${activityID} FOR SHARE`;
    const activity = await tx.activity.findUnique({
      where: { activityID, ...policy, isScored: true },
      select: { activityID: true },
    });
    if (!activity) return { status: false, data: "Activity unavailable" };

    const link = { progressFor: pupil.studentID, progressOf: activityID };
    if (await tx.progress.findFirst({ where: link, select: { progressID: true } })) {
      return { status: false, data: "You already have saved work for this activity." };
    }
    await tx.progress.create({ data: { ...link, ...input.score, data: input.data } });
    return { status: true, data: "Great, your work is saved" };
  });
}
