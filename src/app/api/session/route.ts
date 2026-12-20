import userPermissionCheck, { bearerToken } from "@/lib/utils/userPermissionCheck";

export async function GET(request: Request) {
  const result = await userPermissionCheck(
    bearerToken(request.headers),
    ["STUDENT", "TEACHER"],
    ["ADMIN", "TEACHER", "DEMONSTRATOR"],
  );
  if (!result.status) return Response.json(result, { status: 401 });
  const actor = result.data;
  return Response.json(
    {
      userID: actor.uid,
      email: actor.email,
      userType: actor.userType,
      role: actor.userType === "TEACHER" ? actor.role : undefined,
      status: "ACTIVE",
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
