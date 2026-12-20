import userPermissionCheck, { bearerToken } from "@/lib/utils/userPermissionCheck";

export default async function notificationsValidator(
  headers: Headers,
): Promise<{ status: boolean; data: any }> {
  const token = bearerToken(headers);
  const userPermissions = await userPermissionCheck(
    token,
    ["STUDENT", "TEACHER"],
    ["ADMIN", "TEACHER"],
  );
  if (!userPermissions.status) return userPermissions;

  return { status: true, data: { userPermissions: userPermissions.data } };
}
