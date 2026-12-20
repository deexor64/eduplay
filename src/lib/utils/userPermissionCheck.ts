import { prisma } from "@/lib/prisma";
import { supabaseServer } from "@/lib/supabaseServer";
import type { TeacherRole, UserType } from "@prisma/client";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { z } from "zod";

export type Pupil = { userType: "STUDENT"; studentID: string; grade: number };
type Staff = { userType: "TEACHER"; teacherID: string; role: TeacherRole };
export type Actor = { uid: string; authId: string; email: string } & (Pupil | Staff);

type SessionProfile = {
  userID: string;
  email: string;
  teacherID: string | null;
  role: TeacherRole | null;
  studentID: string | null;
  grade: number | null;
};

const denied = { status: false, data: "Unauthorized" } as const;
const unavailable = {
  status: false,
  data: "Session verification unavailable",
  unavailable: true,
} as const;

/** Only record the failing service and a safe error code, never provider messages or tokens. */
function verificationFailure(stage: "auth" | "database", error: unknown) {
  let code = "unavailable";
  if (error && typeof error === "object") {
    const value = "code" in error ? error.code : "errorCode" in error ? error.errorCode : null;
    if (typeof value === "string" && /^P[0-9]{4}$/.test(value)) code = value;
  }
  console.warn("Session verification failed", stage, code);
  return unavailable;
}

/** Only a single Bearer credential is accepted at API boundaries. */
export function bearerToken(headers: Headers) {
  return /^Bearer ([^\s,]+)$/i.exec(headers.get("authorization") ?? "")?.[1];
}

/** Resolve the current app profile for every operation, including server actions. */
export default async function userPermissionCheck(
  token: string | undefined,
  types: UserType[],
  roles: TeacherRole[],
): Promise<typeof denied | typeof unavailable | { status: true; data: Actor }> {
  if (!token || typeof token !== "string") return denied;
  let stage: "auth" | "database" = "auth";
  try {
    const {
      data: { user },
      error,
    } = await supabaseServer().auth.getUser(token);
    if (error) {
      if (isAuthRetryableFetchError(error) || (error.status ?? 0) >= 500) {
        return verificationFailure("auth", error);
      }
      return denied;
    }
    if (!user?.email_confirmed_at || !user.email) return denied;

    // getUser verifies the JWT. Also require its session to survive sign-out.
    const claims = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
    const session = z.string().uuid().parse(claims.session_id);

    stage = "database";
    // Read the live session and both profile links in one snapshot. Keep both
    // joins optional so we can reject missing and ambiguous profiles below.
    const profiles = await prisma.$queryRaw<SessionProfile[]>`
      SELECT u."userID", u.email, t."teacherID", t.role, p."studentID", p.grade
      FROM auth.sessions AS s
      JOIN "User" AS u ON u."authId" = s.user_id
      LEFT JOIN "Teacher" AS t ON t."userID" = u."userID"
      LEFT JOIN "Student" AS p ON p."userID" = u."userID"
      WHERE s.id = ${session}::uuid AND s.user_id = ${user.id}::uuid
        AND (s.not_after IS NULL OR s.not_after > now())
        AND u.status = 'ACTIVE'`;
    if (profiles.length !== 1) return denied;

    const { userID: uid, email, teacherID, role, studentID, grade } = profiles[0];
    const identity = { uid, authId: user.id, email: user.email };
    if (
      teacherID &&
      studentID === null &&
      role &&
      types.includes("TEACHER") &&
      roles.includes(role)
    ) {
      // Follow an administrator's confirmed self-service email change by immutable ID.
      if (role === "ADMIN" && email !== user.email) {
        await prisma.user.update({ where: { userID: uid }, data: { email: user.email } });
      }
      return {
        status: true,
        data: {
          ...identity,
          userType: "TEACHER",
          role,
          teacherID,
        },
      };
    }
    if (
      studentID &&
      teacherID === null &&
      grade !== null &&
      types.includes("STUDENT") &&
      Number.isInteger(grade) &&
      grade >= 1 &&
      grade <= 5
    ) {
      return {
        status: true,
        data: {
          ...identity,
          userType: "STUDENT",
          studentID,
          grade,
        },
      };
    }
    return denied;
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof z.ZodError) return denied;
    return verificationFailure(stage, error);
  }
}
