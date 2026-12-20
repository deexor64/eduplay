"use server";

import { prisma } from "@/lib/prisma";
import { UserStatus } from "@prisma/client";
import userPermissionCheck from "@/lib/utils/userPermissionCheck";
import { z } from "zod";

export async function updateUserStatus(userID: string, status: UserStatus, token: string) {
  const auth = await userPermissionCheck(token, ["TEACHER"], ["ADMIN"]);
  if (!auth.status || userID === auth.data.uid) throw new Error("Unauthorized");
  z.string().min(1).parse(userID);
  z.nativeEnum(UserStatus).parse(status);
  await prisma.user.update({ where: { userID }, data: { status } });
}
