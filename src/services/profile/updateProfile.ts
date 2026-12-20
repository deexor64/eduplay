import { z } from "zod";
import type { UserType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import userPermissionCheck from "@/lib/utils/userPermissionCheck";
import { mediaKey } from "../media/references";

const profile = z
  .object({
    firstName: z.string().trim().min(1).max(80).optional(),
    lastName: z.string().trim().min(1).max(80).optional(),
    displayPicUrl: z.string().optional(),
  })
  .strict();
export type ProfileUpdate = z.infer<typeof profile>;

export async function updateProfile(type: UserType, input: ProfileUpdate, token: string) {
  const auth = await userPermissionCheck(token, [type], ["ADMIN", "TEACHER"]);
  if (!auth.status) throw new Error("Unauthorized");
  const data = profile.parse(input);
  if (
    data.displayPicUrl !== undefined &&
    !mediaKey(data.displayPicUrl, "profile", auth.data.authId)
  ) {
    throw new Error("Invalid photo");
  }
  await prisma.user.update({ where: { userID: auth.data.uid }, data });
  return { status: true, message: "Profile updated" };
}
