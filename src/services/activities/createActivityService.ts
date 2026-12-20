import type validate from "@/validators/activities/createActivityValidator";
import { prisma } from "@/lib/prisma";

export default async function createActivityService(
  data: Extract<Awaited<ReturnType<typeof validate>>, { status: true }>["data"],
) {
  const existing = await prisma.activity.create({
    data: {
      title: data.title,
      section: data.section,
      instructions: data.instructions,
      activityData: data.activityData,
      isScored: data.options.isScored,
      grade: data.options.grade,
      difficulty: data.options.difficulty,
      subject: data.options.subject,
      template: {
        connect: { templateCode: data.templateCode },
      },
      teacher: {
        connect: { teacherID: data.userPermissions.teacherID },
      },
    },
    select: {
      activityID: true,
    },
  });

  return { status: true, data: existing.activityID };
}
