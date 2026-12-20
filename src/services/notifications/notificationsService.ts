import { audience } from "./audience";
import { prisma } from "@/lib/prisma";
import type { Actor } from "@/lib/utils/userPermissionCheck";

export default async function notificationsService(data: { userPermissions: Actor }) {
  const where = audience(data.userPermissions);

  const notifications = await prisma.notification.findMany({
    where,
    select: {
      notificationID: true,
      title: true,
      message: true,
      type: true,
      createdAt: true,
      reads: {
        where: { userID: data.userPermissions.uid },
        select: { notificationReadID: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const formattedNotifications = notifications.map((notification) => ({
    notificationID: notification.notificationID,
    title: notification.title,
    message: notification.message,
    type: notification.type,
    createdAt: notification.createdAt,
    isRead: (notification.reads?.length ?? 0) > 0,
  }));

  return { status: true, data: { notifications: formattedNotifications } };
}
