import { eligibleActivity } from "./eligibility";
import { prisma } from "@/lib/prisma";

export default async function activitiesService(
  data: any,
): Promise<{ status: boolean; data: any }> {
  const student = data.userPermissions.userType === "STUDENT" ? data.userPermissions : null;
  if (student && !student.studentID) return { status: false, data: "Missing pupil" };

  let whereActivities: any = {
    section: data.section ? { contains: data.section, mode: "insensitive" } : undefined,
    title: data.title ? { contains: data.title, mode: "insensitive" } : undefined,
    status: data.status,
    subject: data.subject,
    grade: data.grade,
    difficulty: data.difficulty,
  };

  if (student) Object.assign(whereActivities, eligibleActivity(student, data.grade));

  let selectActivities: any = {
    activityID: true,
    section: true,
    title: true,
    status: true,
    subject: true,
    grade: true,
    difficulty: true,
    isScored: true,
    createdAt: true,
  };

  if (data.userPermissions.userType === "STUDENT") {
    // status: Status is not shown to students
    delete selectActivities.status;
  }

  let activities = await prisma.activity.findMany({
    where: whereActivities,
    select: selectActivities,
    skip: (data.page - 1) * data.limit,
    take: data.limit,
  });

  // Add "new" status atribute to activites if activity is a new one
  const d = new Date(); // 14 days
  const n = new Date();
  d.setDate(n.getDate() - 14);

  activities = activities.map((a: any) => {
    const newActivity = a.createdAt >= d;
    return { ...a, newActivity, createdAt: undefined };
  });

  // For students include a "Completed" field
  // ISSUE: Not correctly counting total values with completed attribute
  if (data.userPermissions.userType === "STUDENT") {
    const studentID = student.studentID;

    // Get all progress records for this student
    const progresses = await prisma.progress.findMany({
      where: { progressFor: studentID },
      select: {
        progressOf: true,
        progressID: true,
      },
    });

    // Create a map from activityID to progressID
    const progressMap: { [key: string]: string } = {};
    progresses.forEach((p) => {
      progressMap[String(p.progressOf)] = p.progressID;
    });

    // Add completed attribute and progressID if completed
    activities = activities.map((a: any) => {
      const completed = progressMap[String(a.activityID)] !== undefined;
      return completed
        ? {
            ...a,
            newActivity: false,
            completed: true,
            progressID: progressMap[String(a.activityID)],
          }
        : { ...a, completed: false };
    });

    // Filter if filter is set
    if (data.completed === "Completed") {
      activities = activities.filter((a: any) => a.completed);
    } else if (data.completed === "Not Completed") {
      activities = activities.filter((a: any) => !a.completed);
    }
  }

  // Total records
  const total = await prisma.activity.count({
    where: whereActivities,
  });

  return { status: true, data: { activities, total } };
}
