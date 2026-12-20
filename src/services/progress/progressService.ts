import { prisma } from "@/lib/prisma";

type Points = { earned: number; possible: number };

function percentage({ earned, possible }: Points) {
  return possible > 0 ? Math.round((100 * earned) / possible) : 0;
}

/** Summarize saved results without loading responses or recalculating historical grades. */
export default async function progressService(data: { userPermissions: { studentID: string } }) {
  const { studentID } = data.userPermissions;
  if (!studentID) return { status: false as const, data: "Missing pupil" };
  const progresses = await prisma.progress.findMany({
    where: { progressFor: studentID },
    select: {
      progressID: true,
      createdAt: true,
      baseScore: true,
      maxScore: true,
      activity: { select: { subject: true, title: true } },
    },
  });

  const totalCompleted = progresses.length;
  const overall = { earned: 0, possible: 0 };
  const subjects = new Map<string, Points>();
  for (const { activity, baseScore, maxScore } of progresses) {
    const points = subjects.get(activity.subject) ?? { earned: 0, possible: 0 };
    // A historical result without a scale still counts as a completion.
    if (maxScore > 0) {
      points.earned += baseScore;
      points.possible += maxScore;
      overall.earned += baseScore;
      overall.possible += maxScore;
    }
    subjects.set(activity.subject, points);
  }
  const averageScore = percentage(overall);
  const subjectStats = Array.from(subjects, ([subject, points]) => ({
    subject,
    score: percentage(points),
  })).sort((a, b) => b.score - a.score || a.subject.localeCompare(b.subject));
  const bestSubject =
    subjectStats.find(({ subject }) => subjects.get(subject)?.possible)?.subject ?? "-";

  const recent = progresses
    .sort(
      (a, b) =>
        b.createdAt.getTime() - a.createdAt.getTime() || a.progressID.localeCompare(b.progressID),
    )
    .slice(0, 5)
    .map(({ activity, baseScore, maxScore }) => ({
      title: activity.title,
      score: baseScore,
      maxScore,
    }));

  // Achievements
  type Achievements =
    | "Student"
    | "First Activity"
    | "Consistent Learner"
    | "Math Whiz"
    | "Science Whiz"
    | "English Whiz";
  const achievements: Array<Achievements> = [];
  // Just being a student in the site
  achievements.push("Student");
  // Complete the first activity
  if (totalCompleted > 0) achievements.push("First Activity");
  // Recent activity within 2 weeks
  const twoWeeksAgo = new Date();
  twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);
  const hasRecent = progresses.some((p) => p.createdAt >= twoWeeksAgo);
  if (hasRecent) achievements.push("Consistent Learner");
  // Get marks greater than 90 for any subject
  if (subjectStats.some((s) => s.subject === "MATHEMATICS" && s.score >= 90))
    achievements.push("Math Whiz");
  if (subjectStats.some((s) => s.subject === "SCIENCE" && s.score >= 90))
    achievements.push("Science Whiz");
  if (subjectStats.some((s) => s.subject === "ENGLISH" && s.score >= 90))
    achievements.push("English Whiz");

  return {
    status: true as const,
    data: {
      totalCompleted,
      averageScore,
      bestSubject,
      subjectStats,
      recent,
      achievements,
    },
  };
}
