"use server";

import { prisma } from "@/lib/prisma";
import userPermissionCheck from "@/lib/utils/userPermissionCheck";
import { audience } from "@/services/notifications/audience";
import { profilePhoto } from "@/services/media/references";

export async function getNavigatorInfo(token: string) {
  const auth = await userPermissionCheck(token, ["TEACHER", "STUDENT"], ["ADMIN", "TEACHER"]);
  if (!auth.status) throw new Error("Unauthorized");
  const userID = auth.data.uid;
  const info = await prisma.user.findUniqueOrThrow({
    where: { userID },
    select: { firstName: true, lastName: true, displayPicUrl: true },
  });
  const unreadCount = await prisma.notification.count({
    where: { ...audience(auth.data), reads: { none: { userID } } },
  });
  return {
    ...info,
    displayPicUrl: profilePhoto(info.displayPicUrl, auth.data.authId),
    unreadCount,
  };
}
