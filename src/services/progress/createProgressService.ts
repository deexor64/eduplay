import type { Progress } from "@prisma/client";
import type { z } from "zod";
import { prisma } from "@/lib/prisma";
import type { Actor } from "@/lib/utils/userPermissionCheck";
import type { submission } from "@/validators/progress/createProgressValidator";
import { eligibleActivity } from "../activities/eligibility";
import { evaluate, type Answer } from "../assessment/answers";
import { readExercise, responses } from "../assessment/contracts";
import { readSnapshot, metadata } from "../assessment/review";

type Submission = z.infer<typeof submission> & {
  userPermissions: Extract<Actor, { userType: "STUDENT" }>;
};

/** A conflict never replaces the first attempt, including unversioned work. */
export default async function createProgressService(input: Submission) {
  const { activityID, userPermissions: pupil } = input;
  const unavailable = { status: false, data: "Activity unavailable." } as const;
  return prisma.$transaction(async (tx) => {
    // Different pupils share the activity lock. Serialize retries on the pupil
    // row so only the first submission is graded, even before a result exists.
    await tx.$queryRaw`SELECT "activityID" FROM "Activity" WHERE "activityID" = ${activityID} FOR SHARE`;
    const [profile] = await tx.$queryRaw<{ grade: number }[]>`
      SELECT p.grade FROM "Student" p JOIN "User" u USING ("userID")
      WHERE p."studentID"=${pupil.studentID} AND p."userID"=${pupil.uid}
        AND u."authId"=${pupil.authId}::uuid AND u.status='ACTIVE' AND p.grade BETWEEN 1 AND 5
        AND NOT EXISTS (SELECT 1 FROM "Teacher" t WHERE t."userID"=p."userID")
      FOR NO KEY UPDATE OF p FOR SHARE OF u`;
    if (!profile) return unavailable;
    const activity = await tx.activity.findUnique({
      where: {
        activityID,
        ...eligibleActivity({ ...pupil, grade: profile.grade }),
        isScored: true,
      },
    });
    if (!activity) return unavailable;
    if (input.revision !== activity.revision)
      return { status: false, data: "This activity changed. Reopen it before submitting." };
    const exercise = readExercise(activity.templateCode, activity.activityData);
    if (!exercise) return unavailable;
    const answers = responses(exercise.prompt, input.answers);
    if (!answers) return { status: false, data: "Give one valid answer for every item." };
    const link = { progressFor: pupil.studentID, progressOf: activityID };
    const existing = await tx.progress.findUnique({ where: { progressFor_progressOf: link } });
    if (existing) return retry(existing, input.revision, answers);

    const { score, feedback } = evaluate(exercise.key, answers);
    const snapshot = {
      activity: {
        ...metadata.parse(activity),
        revision: activity.revision,
        activityData: exercise.prompt,
      },
      answers,
      feedback,
    };
    const row = await tx.progress.create({
      data: {
        ...link,
        baseScore: score.baseScore,
        maxScore: score.maxScore,
        summery: score.summary,
        schemaVersion: 1,
        data: snapshot,
      },
      select: { progressID: true },
    });
    return { status: true, data: { progressID: row.progressID, feedback, score } };
  });
}

function retry(row: Progress, revision: number, answers: Answer[]) {
  const saved = row.schemaVersion === 1 ? readSnapshot(row.data) : null;
  if (
    !saved ||
    saved.activity.revision !== revision ||
    saved.answers.length !== answers.length ||
    saved.answers.some(
      ({ itemID, value }, index) =>
        itemID !== answers[index].itemID || value !== answers[index].value,
    )
  ) {
    return { status: false, data: "You already have saved work. Open your review to see it." };
  }
  return {
    status: true,
    data: {
      progressID: row.progressID,
      feedback: saved.feedback,
      score: { baseScore: row.baseScore, maxScore: row.maxScore, summary: row.summery },
    },
  };
}
