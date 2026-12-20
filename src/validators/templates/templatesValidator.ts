import { z } from "zod";
import userPermissionCheck, { bearerToken } from "@/lib/utils/userPermissionCheck";

export default async function templatesValidator(
  headers: Headers,
  searchParams: URLSearchParams,
): Promise<{ status: boolean; data: any }> {
  const token = bearerToken(headers);
  const userPermissions = await userPermissionCheck(
    token,
    ["TEACHER"],
    ["TEACHER", "ADMIN", "DEMONSTRATOR"],
  );
  if (!userPermissions.status) return userPermissions;

  const zSearchParams = z
    .object({
      templateType: z.string().optional(),
      title: z.string().optional(),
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

  const parsedQuery = zSearchParams.safeParse(Object.fromEntries(searchParams.entries()));
  if (!parsedQuery.success) return { status: false, data: parsedQuery.error.message };

  return { status: true, data: { ...parsedQuery.data, userPermissions: userPermissions.data } };
}
