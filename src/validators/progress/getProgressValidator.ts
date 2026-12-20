import { z } from "zod";
import userPermissionCheck, { bearerToken } from "@/lib/utils/userPermissionCheck";

export default async function getProgressValidator(
  headers: Headers,
  slugParam: unknown,
): Promise<{ status: boolean; data: any }> {
  const token = bearerToken(headers);
  const userPermissions = await userPermissionCheck(token, ["STUDENT"], []);
  if (!userPermissions.status) return userPermissions;

  const zSlugParams = z
    .object({
      progressID: z.string().uuid(),
    })
    .strict();

  const parsedQuery = zSlugParams.safeParse(slugParam);
  if (!parsedQuery.success) return { status: false, data: parsedQuery.error.message };

  return { status: true, data: { ...parsedQuery.data, userPermissions: userPermissions.data } };
}
