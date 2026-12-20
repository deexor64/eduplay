import { readExercise } from "@/services/assessment/contracts";
import { lessonRefs, mediaKey } from "@/services/media/references";
import { z } from "zod";
import { ActivityDifficulty, Subject } from "@prisma/client";
import userPermissionCheck, { bearerToken } from "@/lib/utils/userPermissionCheck";

export default async function createActivityValidator(headers: Headers, formData: unknown) {
  const token = bearerToken(headers);
  const userPermissions = await userPermissionCheck(token, ["TEACHER"], ["ADMIN", "TEACHER"]);
  if (!userPermissions.status || userPermissions.data.userType !== "TEACHER")
    return { status: false as const, code: 401, data: "Unauthorized" };

  const zFormData = z
    .object({
      templateCode: z.string(),
      section: z.string().trim().min(1),
      title: z.string().trim().min(1),
      instructions: z.string().trim().min(1),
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
    return { status: false as const, code: 400, data: "Check the activity details." };
  }

  const activityData = readExercise(
    parsedForm.data.templateCode,
    parsedForm.data.activityData,
    true,
  );
  if (!activityData)
    return {
      status: false as const,
      code: 400,
      data: "Check the blanks, items and options for this template.",
    };
  const references = lessonRefs(activityData);
  if (references.some((ref) => !mediaKey(ref, "lesson", userPermissions.data.authId))) {
    return { status: false as const, code: 400, data: "Invalid lesson image" };
  }

  return {
    status: true as const,
    data: { ...parsedForm.data, activityData, userPermissions: userPermissions.data },
  };
}
