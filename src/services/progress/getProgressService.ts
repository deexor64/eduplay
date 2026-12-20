import { prisma } from "@/lib/prisma";

export default async function getProgressService(
  data: any,
): Promise<{ status: boolean; data: any }> {
  if (!data.userPermissions?.studentID) return { status: false, data: "Progress not found" };
  const progress = await prisma.progress.findUnique({
    where: {
      progressID: data.progressID,
      progressFor: data.userPermissions.studentID,
    },
    select: {
      baseScore: true,
      maxScore: true,
      summery: true,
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

  if (!progress) return { status: false, data: "Progress not found" };

  return {
    status: true,
    data: {
      score: {
        baseScore: progress.baseScore,
        maxScore: progress.maxScore,
        summery: progress.summery,
      },
      data: progress.data,
      activity: {
        ...progress.activity,
        activityData: progress?.data,
      },
    },
  };
}
