"use server";

import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { ActivityStatus } from "@prisma/client";
import userPermissionCheck from "@/lib/utils/userPermissionCheck";

export async function updateActivityStatus(
  activityID: string,
  status: ActivityStatus,
  token: string,
) {
  const userPermissions = await userPermissionCheck(token, ["TEACHER"], ["ADMIN"]);
  if (!userPermissions.status) throw new Error("Unauthorized");

  z.string().uuid().parse(activityID);
  z.nativeEnum(ActivityStatus).parse(status);
  try {
    await prisma.activity.update({
      where: {
        activityID: activityID,
      },
      data: {
        status: status,
      },
    });
  } catch (e) {
    throw new Error("Activity not found");
  }
}
