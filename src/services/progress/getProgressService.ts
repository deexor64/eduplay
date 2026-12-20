import { prisma } from "@/lib/prisma";
import { legacyReview, readSnapshot } from "@/services/assessment/review";

export default async function getProgressService(data: {
  progressID: string;
  userPermissions: { studentID: string };
}) {
  const missing = { status: false, data: "Progress not found" } as const;
  if (!data.userPermissions?.studentID) return missing;
  const progress = await prisma.progress.findUnique({
    where: { progressID: data.progressID, progressFor: data.userPermissions.studentID },
    select: {
      baseScore: true,
      maxScore: true,
      summery: true,
      schemaVersion: true,
      data: true,
      activity: {
        select: {
          title: true,
          section: true,
          instructions: true,
          difficulty: true,
          subject: true,
          grade: true,
          isScored: true,
          status: true,
          templateCode: true,
        },
      },
    },
  });
  if (!progress) return missing;
  const score = {
    baseScore: progress.baseScore,
    maxScore: progress.maxScore,
    summary: progress.summery,
  };
  const legacy = progress.schemaVersion == null;
  const saved = progress.schemaVersion === 1 ? readSnapshot(progress.data) : null;
  const historical = legacy ? legacyReview(progress.activity.templateCode, progress.data) : null;
  const details =
    saved ??
    (historical && {
      activity: { ...progress.activity, activityData: historical.activityData },
      answers: historical.answers,
    });
  return { status: true as const, data: { score, legacy, ...details } };
}
