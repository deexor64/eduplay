import type { Pupil } from "@/lib/utils/userPermissionCheck";

export function eligibleActivity(pupil: Pupil, grade?: number) {
  if (!pupil.studentID || !Number.isInteger(pupil.grade) || pupil.grade < 1 || pupil.grade > 5) {
    throw new Error("Missing pupil profile");
  }
  return { status: "PUBLISHED" as const, grade: { gte: 1, lte: pupil.grade, equals: grade } };
}
