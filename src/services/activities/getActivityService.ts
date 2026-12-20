import { readExercise, pupilPrompt } from "../assessment/contracts";
import { eligibleActivity } from "./eligibility";
import type { Actor } from "@/lib/utils/userPermissionCheck";
import { prisma } from "@/lib/prisma";

export default async function getActivityService(data: {
  activityID: string;
  userPermissions: Actor;
}) {
  const activity = await prisma.activity.findUnique({
    where: {
      activityID: data.activityID,
      ...(data.userPermissions.userType === "STUDENT"
        ? eligibleActivity(data.userPermissions)
        : {}),
    },
    select: {
      activityID: true,
      revision: true,
      title: true,
      instructions: true,
      activityData: true,
      status: true,
      subject: true,
      grade: true,
      difficulty: true,
      isScored: true,
      templateCode: true,
      section: true,
    },
  });

  if (!activity) return { status: false, data: "Activity unavailable" };
  const exercise = readExercise(activity.templateCode, activity.activityData);
  if (!exercise) return { status: false, data: "Invalid activity" };
  const scored = data.userPermissions.userType === "STUDENT" && activity.isScored;
  return {
    status: true,
    data: {
      ...activity,
      activityData: scored ? pupilPrompt(exercise.prompt) : exercise.prompt,
      ...(scored ? {} : { practiceKey: exercise.key }),
    },
  };
}
