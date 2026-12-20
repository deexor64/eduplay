"use server";

import { prisma } from "@/lib/prisma";
import { TeacherRole, UserType } from "@prisma/client";
import userPermissionCheck from "@/lib/utils/userPermissionCheck";
import { supabaseServer } from "@/lib/supabaseServer";
import { z } from "zod";

const changes = z
  .object({
    email: z.string().trim().email().toLowerCase().optional(),
    indexNumber: z.string().trim().min(1).max(80).optional(),
    role: z.nativeEnum(TeacherRole).optional(),
    grade: z.number().int().min(1).max(5).optional(),
  })
  .strict();

export async function updateUserInfo(
  userID: string,
  type: UserType,
  input: z.infer<typeof changes>,
  token: string,
) {
  const auth = await userPermissionCheck(token, ["TEACHER"], ["ADMIN"]);
  if (!auth.status) throw new Error("Unauthorized");
  z.string().min(1).parse(userID);
  z.nativeEnum(UserType).parse(type);
  const { email, indexNumber, grade, role } = changes.parse(input);
  const user = await prisma.user.findUnique({
    where: { userID },
    include: { teacher: true, student: true },
  });
  if (
    !user?.authId ||
    Boolean(user.teacher) !== (type === "TEACHER") ||
    Boolean(user.student) !== (type === "STUDENT") ||
    (user.teacher ? grade !== undefined : role !== undefined)
  )
    throw new Error("Invalid profile");
  if (auth.data.uid === userID && ((role && role !== "ADMIN") || (email && email !== user.email))) {
    throw new Error("Use profile settings for your own account");
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { userID },
        data: {
          email,
          ...(user.teacher
            ? { teacher: { update: { indexNumber, role } } }
            : { student: { update: { indexNumber, grade } } }),
        },
      });
      if (email && email !== user.email) {
        const { error } = await supabaseServer().auth.admin.updateUserById(user.authId!, { email });
        if (error) throw error;
      }
    });
  } catch {
    throw new Error("Failed to update user");
  }
  return { status: true, message: "User info updated" };
}
