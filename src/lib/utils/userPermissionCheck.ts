import { prisma } from "@/lib/prisma";
import { supabaseServer } from "@/lib/supabaseServer";
import type { TeacherRole, UserType } from "@prisma/client";
import { z } from "zod";

export type Pupil = { userType: "STUDENT"; studentID: string; grade: number };
type Staff = { userType: "TEACHER"; teacherID: string; role: TeacherRole };
export type Actor = { uid: string; authId: string; email: string } & (Pupil | Staff);

const denied = { status: false, data: "Unauthorized" } as const;

/** Only a single Bearer credential is accepted at API boundaries. */
export function bearerToken(headers: Headers) {
  return /^Bearer ([^\s,]+)$/i.exec(headers.get("authorization") ?? "")?.[1];
}

/** Resolve the current app profile for every operation, including server actions. */
export default async function userPermissionCheck(
  token: string | undefined,
  types: UserType[],
  roles: TeacherRole[],
): Promise<typeof denied | { status: true; data: Actor }> {
  if (!token || typeof token !== "string") return denied;
  try {
    const {
      data: { user },
      error,
    } = await supabaseServer().auth.getUser(token);
    if (error || !user?.email_confirmed_at || !user.email) return denied;

    // getUser verifies the JWT. Also require its session to survive sign-out.
    const claims = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
    const session = z.string().uuid().parse(claims.session_id);
    const live = await prisma.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM auth.sessions WHERE id = ${session}::uuid AND user_id = ${user.id}::uuid
        AND (not_after IS NULL OR not_after > now())`;
    if (live.length !== 1) return denied;

    const account = await prisma.user.findUnique({
      where: { authId: user.id },
      include: { teacher: true, student: true },
    });
    if (!account || account.status !== "ACTIVE") return denied;
    const { teacher, student, userID: uid } = account;
    const identity = { uid, authId: user.id, email: user.email };
    if (
      teacher &&
      !student &&
      teacher.teacherID &&
      types.includes("TEACHER") &&
      roles.includes(teacher.role)
    ) {
      // Follow an administrator's confirmed self-service email change by immutable ID.
      if (teacher.role === "ADMIN" && account.email !== user.email) {
        await prisma.user.update({ where: { userID: uid }, data: { email: user.email } });
      }
      return {
        status: true,
        data: {
          ...identity,
          userType: "TEACHER",
          role: teacher.role,
          teacherID: teacher.teacherID,
        },
      };
    }
    if (
      student &&
      !teacher &&
      student.studentID &&
      types.includes("STUDENT") &&
      Number.isInteger(student.grade) &&
      student.grade >= 1 &&
      student.grade <= 5
    ) {
      return {
        status: true,
        data: {
          ...identity,
          userType: "STUDENT",
          studentID: student.studentID,
          grade: student.grade,
        },
      };
    }
  } catch {
    // Never expose provider errors, tokens or database details.
  }
  return denied;
}
