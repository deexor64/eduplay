"use server";

import { updateProfile, type ProfileUpdate } from "@/services/profile/updateProfile";

export async function updateStudentInfo(input: ProfileUpdate, token: string) {
  return updateProfile("STUDENT", input, token);
}
