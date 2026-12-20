import { z } from "zod";
import { TeacherRole, UserStatus, UserType } from "@prisma/client";
import userPermissionCheck, { bearerToken } from "@/lib/utils/userPermissionCheck";

const userFilters = z
  .object({
    userListType: z.nativeEnum(UserType),
    indexNumber: z.string().optional(),
    fullName: z.string().optional(),
    grade: z
      .enum(["1", "2", "3", "4", "5"])
      .transform((grade) => parseInt(grade))
      .optional(),
    role: z.nativeEnum(TeacherRole).optional(),
    email: z.string().optional(),
    verified: z.enum(["VERIFIED", "UNVERIFIED"]).optional(),
    status: z.nativeEnum(UserStatus).optional(),
    page: z
      .string()
      .transform((val) => parseInt(val))
      .pipe(z.number().min(1)),
    limit: z
      .string()
      .transform((val) => parseInt(val))
      .pipe(z.number().min(1).max(100)),
  })
  .strict();

export type UserFilters = z.infer<typeof userFilters>;

export default async function usersValidator(
  headers: Headers,
  searchParams: URLSearchParams,
): Promise<{ status: boolean; data: any }> {
  const token = bearerToken(headers);
  const userPermissions = await userPermissionCheck(token, ["TEACHER"], ["ADMIN"]);
  if (!userPermissions.status) return userPermissions;

  const parsedQuery = userFilters.safeParse(Object.fromEntries(searchParams.entries()));
  if (!parsedQuery.success) return { status: false, data: parsedQuery.error.message };

  return { status: true, data: { ...parsedQuery.data } };
}
