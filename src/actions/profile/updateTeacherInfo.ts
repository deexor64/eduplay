"use server";

import { updateProfile, type ProfileUpdate } from "@/services/profile/updateProfile";

export async function updateTeacherInfo(input: ProfileUpdate, token: string) {
  return updateProfile("TEACHER", input, token);
}
