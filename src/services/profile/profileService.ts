import { prisma } from "@/lib/prisma";
import type { Actor } from "@/lib/utils/userPermissionCheck";
import notificationsService from "../notifications/notificationsService";
import { profilePhoto } from "../media/references";

export default async function profileService({ userPermissions }: { userPermissions: Actor }) {
  const user = await prisma.user.findUnique({
    where: { userID: userPermissions.uid },
    select: {
      userID: true,
      firstName: true,
      lastName: true,
      email: true,
      displayPicUrl: true,
      status: true,
      teacher: { select: { teacherID: true, indexNumber: true, role: true } },
      student: { select: { studentID: true, indexNumber: true, grade: true } },
    },
  });
  if (!user) return { status: false, data: "Profile unavailable" };
  user.displayPicUrl = profilePhoto(user.displayPicUrl, userPermissions.authId);
  const messages = user.teacher ? (await notificationsService({ userPermissions })).data : {};
  return { status: true, data: { ...user, ...messages } };
}
