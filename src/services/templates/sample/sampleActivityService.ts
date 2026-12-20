import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { readExercise } from "@/services/assessment/contracts";
import { metadata } from "@/services/assessment/review";

export default async function sampleActivityService({ templateCode }: { templateCode: string }) {
  const row = await prisma.template.findUnique({
    where: { templateCode },
    select: { sampleActivity: true },
  });
  const sample = metadata
    .omit({ isScored: true })
    .extend({ activityData: z.unknown() })
    .safeParse(row?.sampleActivity);
  if (!sample.success || sample.data.templateCode !== templateCode)
    return { status: false as const, data: "Sample unavailable" };
  const exercise = readExercise(templateCode, sample.data.activityData);
  if (!exercise) return { status: false as const, data: "Sample unavailable" };
  return {
    status: true as const,
    data: {
      sampleActivity: {
        ...sample.data,
        isScored: false,
        activityData: exercise.prompt,
        practiceKey: exercise.key,
      },
    },
  };
}
