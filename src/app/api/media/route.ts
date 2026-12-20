import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { supabaseServer } from "@/lib/supabaseServer";
import userPermissionCheck, { bearerToken } from "@/lib/utils/userPermissionCheck";
import { readableObject } from "@/services/media/access";
import { buckets } from "@/services/media/references";
import { validateImage } from "@/validators/media/image";

function authorize(request: Request) {
  return userPermissionCheck(
    bearerToken(request.headers),
    ["STUDENT", "TEACHER"],
    ["TEACHER", "ADMIN"],
  );
}

export async function POST(request: Request) {
  const auth = await authorize(request);
  if (!auth.status) return new Response(null, { status: 401 });
  const category = new URL(request.url).searchParams.get("category");
  if (category !== "profile" && !(category === "lesson" && auth.data.userType === "TEACHER")) {
    return new Response(null, { status: 403 });
  }
  const image = await validateImage(request);
  if (!image) return new Response(null, { status: 415 });
  const key = auth.data.authId + "/" + randomUUID() + ".webp";
  const bucket = supabaseServer().storage.from(buckets[category]);
  const { error } = await bucket.upload(key, image, { contentType: "image/webp", upsert: false });
  if (error) return new Response(null, { status: 503 });
  return Response.json({ reference: category + "/" + key });
}

export async function GET(request: Request) {
  const auth = await authorize(request);
  if (!auth.status) return new Response(null, { status: 401 });
  const search = new URL(request.url).searchParams;
  const object = await readableObject(
    auth.data,
    search.get("reference") ?? "",
    search.get("record"),
  );
  if (!object) return new Response(null, { status: 404 });
  if (object.category === "bundled") {
    const bytes = await readFile("public" + object.path);
    return new Response(new Uint8Array(bytes), {
      headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-store" },
    });
  }
  const bucket = supabaseServer().storage.from(buckets[object.category]);
  const { data, error } = await bucket.download(object.key);
  if (error) return new Response(null, { status: 404 });
  return new Response(data, {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
