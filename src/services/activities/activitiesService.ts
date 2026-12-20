import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { ActivityQuery } from "@/validators/activities/activitiesValidator";
import { eligibleActivity } from "./eligibility";

/** Apply eligibility and completion to the whole library before taking a page. */
export default async function activitiesService(data: ActivityQuery) {
  const pupil = data.userPermissions.userType === "STUDENT" ? data.userPermissions : null;
  const ownProgress = pupil ? { progressFor: pupil.studentID } : undefined;
  const where: Prisma.ActivityWhereInput = {
    section: data.section ? { contains: data.section, mode: "insensitive" } : undefined,
    title: data.title ? { contains: data.title, mode: "insensitive" } : undefined,
    subject: data.subject,
    difficulty: data.difficulty,
    ...(pupil ? eligibleActivity(pupil, data.grade) : { status: data.status, grade: data.grade }),
  };
  if (ownProgress && data.completed) {
    where.progress = data.completed === "Completed" ? { some: ownProgress } : { none: ownProgress };
  }

  const rows = await prisma.activity.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { activityID: "asc" }],
    skip: (data.page - 1) * data.limit,
    take: data.limit,
    select: {
      activityID: true,
      section: true,
      title: true,
      status: !pupil,
      subject: true,
      grade: true,
      difficulty: true,
      isScored: true,
      createdAt: true,
      progress: ownProgress ? { where: ownProgress, select: { progressID: true } } : false,
    },
  });
  const total = await prisma.activity.count({ where });
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 14);
  const activities = rows.map(({ createdAt, progress, ...activity }) => {
    const newActivity = createdAt >= cutoff;
    if (!pupil) return { ...activity, newActivity };
    const progressID = progress?.[0]?.progressID;
    return {
      ...activity,
      newActivity: newActivity && !progressID,
      completed: !!progressID,
      progressID,
    };
  });

  return { status: true, data: { activities, total } };
}
