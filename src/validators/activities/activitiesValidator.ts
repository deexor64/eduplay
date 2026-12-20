import { z } from "zod";
import { ActivityDifficulty, ActivityStatus, Subject } from "@prisma/client";
import userPermissionCheck, { bearerToken, type Actor } from "@/lib/utils/userPermissionCheck";

const zSearchParams = z
  .object({
    section: z.string().optional(),
    title: z.string().optional(),
    status: z.nativeEnum(ActivityStatus).optional(),
    subject: z.nativeEnum(Subject).optional(),
    grade: z
      .enum(["1", "2", "3", "4", "5"])
      .transform((grade) => parseInt(grade))
      .optional(),
    difficulty: z.nativeEnum(ActivityDifficulty).optional(),
    completed: z.enum(["Completed", "Not Completed"]).optional(),
    page: z
      .string()
      .transform((val) => parseInt(val))
      .pipe(z.number().min(1)),
    limit: z
      .string()
      .transform((val) => parseInt(val))
      .pipe(z.number().min(1)),
  })
  .strict();

export type ActivityQuery = z.infer<typeof zSearchParams> & { userPermissions: Actor };

export default async function activitiesValidator(headers: Headers, searchParams: URLSearchParams) {
  const token = bearerToken(headers);
  const userPermissions = await userPermissionCheck(
    token,
    ["STUDENT", "TEACHER"],
    ["ADMIN", "TEACHER"],
  );
  if (!userPermissions.status) return userPermissions;

  const parsedQuery = zSearchParams.safeParse(Object.fromEntries(searchParams.entries()));
  if (!parsedQuery.success) return { status: false as const, data: parsedQuery.error.message };

  return {
    status: true as const,
    data: { ...parsedQuery.data, userPermissions: userPermissions.data },
  };
}
