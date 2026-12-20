"use server";

import { prisma } from "@/lib/prisma";
import userPermissionCheck from "@/lib/utils/userPermissionCheck";
import { audience } from "@/services/notifications/audience";
import { z } from "zod";

export async function markNotificationAsRead(notificationID: string, token: string) {
  const auth = await userPermissionCheck(token, ["STUDENT", "TEACHER"], ["ADMIN", "TEACHER"]);
  if (!auth.status) throw new Error("Unauthorized");
  z.string().uuid().parse(notificationID);
  const visible = await prisma.notification.findUnique({
    where: { notificationID, ...audience(auth.data) },
    select: { notificationID: true },
  });
  if (!visible) throw new Error("Notification unavailable");
  const link = { notificationID, userID: auth.data.uid };
  await prisma.notificationRead.upsert({
    where: { notificationID_userID: link },
    update: {},
    create: link,
  });
  return { status: true, message: "Notification marked as read" };
}
