import userPermissionCheck, { bearerToken } from "@/lib/utils/userPermissionCheck";

export default async function profileValidator(
  headers: Headers,
  searchParams: URLSearchParams,
): Promise<{ status: boolean; data: any }> {
  const token = bearerToken(headers);
  const userPermissions = await userPermissionCheck(
    token,
    ["STUDENT", "TEACHER"],
    ["ADMIN", "TEACHER"],
  );
  if (!userPermissions.status) return userPermissions;

  // The authenticated account is the only valid scope.
  if (searchParams.size) return { status: false, data: "Unexpected query parameters" };
  return { status: true, data: { userPermissions: userPermissions.data } };
}
