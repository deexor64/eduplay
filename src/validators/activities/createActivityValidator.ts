import { lessonRefs, mediaKey } from "@/services/media/references";
import { z } from "zod";
import { ActivityDifficulty, Subject } from "@prisma/client";
import userPermissionCheck, { bearerToken } from "@/lib/utils/userPermissionCheck";

export default async function createActivityValidator(
  headers: Headers,
  formData: unknown,
): Promise<{ status: boolean; data: any }> {
  const token = bearerToken(headers);
  const userPermissions = await userPermissionCheck(token, ["TEACHER"], ["ADMIN", "TEACHER"]);
  if (!userPermissions.status) return userPermissions;

  const zFormData = z
    .object({
      templateCode: z.string(),
      section: z.string(),
      title: z.string(),
      instructions: z.string(),
      activityData: z.record(z.unknown()),
      options: z.object({
        isScored: z.boolean(),
        grade: z.enum(["1", "2", "3", "4", "5"]).transform((value) => parseInt(value)),
        subject: z.nativeEnum(Subject),
        difficulty: z.nativeEnum(ActivityDifficulty),
      }),
    })
    .strict();

  const parsedForm = zFormData.safeParse(formData);

  if (!parsedForm.success) {
    return { status: false, data: parsedForm.error.message };
  }

  const references = lessonRefs(parsedForm.data.activityData);
  if (references.some((ref) => !mediaKey(ref, "lesson", userPermissions.data.authId))) {
    return { status: false, data: "Invalid lesson image" };
  }

  return { status: true, data: { ...parsedForm.data, userPermissions: userPermissions.data } };
}
