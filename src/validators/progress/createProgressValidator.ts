import { z } from "zod";
import userPermissionCheck, { bearerToken } from "@/lib/utils/userPermissionCheck";
import { answer } from "@/services/assessment/answers";

export const submission = z
  .object({
    activityID: z.string().uuid(),
    revision: z.number().int().positive(),
    answers: z.array(answer).min(1),
  })
  .strict();

export default async function createProgressValidator(headers: Headers, formData: unknown) {
  const user = await userPermissionCheck(bearerToken(headers), ["STUDENT"], []);
  if (!user.status || user.data.userType !== "STUDENT")
    return { status: false as const, code: 401, data: "Unauthorized" };
  const parsed = submission.safeParse(formData);
  if (!parsed.success)
    return {
      status: false as const,
      code: 400,
      data: "Submit one answer for each item and the activity revision.",
    };
  return { status: true as const, data: { ...parsed.data, userPermissions: user.data } };
}
