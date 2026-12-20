import type { Actor } from "@/lib/utils/userPermissionCheck";

export function audience(actor: Actor) {
  const individual =
    actor.userType === "STUDENT"
      ? { forStudent: actor.studentID, forTeacher: null }
      : { forTeacher: actor.teacherID, forStudent: null };
  return {
    OR: [
      { ...individual, group: null },
      { group: actor.userType, forTeacher: null, forStudent: null },
    ],
  };
}
