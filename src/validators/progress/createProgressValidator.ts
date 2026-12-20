import { z } from "zod";
import userPermissionCheck, { bearerToken } from "@/lib/utils/userPermissionCheck";

export default async function createProgressValidator(
  headers: Headers,
  formData: unknown,
): Promise<{ status: boolean; data: any }> {
  const token = bearerToken(headers);
  const userPermissions = await userPermissionCheck(token, ["STUDENT"], []);
  if (!userPermissions.status) return userPermissions;

  const zFormData = z
    .object({
      activityID: z.string().uuid(),
      score: z.object({
        baseScore: z.number().min(0),
        maxScore: z.number().min(0),
        summery: z.string(),
      }),
      data: z.record(z.unknown()),
    })
    .strict();

  const parsed = zFormData.safeParse(formData);
  if (!parsed.success) {
    return { status: false, data: parsed.error.message };
  }

  return { status: true, data: { ...parsed.data, userPermissions: userPermissions.data } };
}
