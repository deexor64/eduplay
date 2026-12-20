import { z } from "zod";
import userPermissionCheck, { bearerToken } from "@/lib/utils/userPermissionCheck";

export default async function getActivityValidator(
  headers: Headers,
  slugParam: unknown,
): Promise<{ status: boolean; data: any }> {
  const token = bearerToken(headers);
  const userPermissions = await userPermissionCheck(
    token,
    ["TEACHER", "STUDENT"],
    ["ADMIN", "TEACHER"],
  );
  if (!userPermissions.status) return userPermissions;

  const zSlugParams = z
    .object({
      preview: userPermissions.data.userType === "TEACHER" ? z.literal("true") : z.null(),
      activityID: z.string().uuid(),
    })
    .strict();

  const parsedQuery = zSlugParams.safeParse(slugParam);
  if (!parsedQuery.success) return { status: false, data: parsedQuery.error.message };

  return { status: true, data: { ...parsedQuery.data, userPermissions: userPermissions.data } };
}
