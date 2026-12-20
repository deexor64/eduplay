import { z } from "zod";

export const buckets = { profile: "eduplay-profile-photos", lesson: "eduplay-lesson-media" };
export type Category = keyof typeof buckets;

export function mediaKey(value: string, category: Category, owner?: string) {
  const [kind, uid, file, ...extra] = value.split("/");
  if (
    kind !== category ||
    extra.length ||
    (owner && uid !== owner) ||
    !z.string().uuid().safeParse(uid).success ||
    !file?.endsWith(".webp") ||
    !z.string().uuid().safeParse(file.slice(0, -5)).success
  )
    return null;
  return uid + "/" + file;
}

export function profilePhoto(value: string, owner: string) {
  return mediaKey(value, "profile", owner) ? value : "/images/avatar.png";
}

export function lessonRefs(value: unknown): string[] {
  if (typeof value === "string") return value.startsWith("lesson/") ? [value] : [];
  if (value && typeof value === "object") return Object.values(value).flatMap(lessonRefs);
  return [];
}

export function validImage(image: string) {
  return (
    Boolean(mediaKey(image, "lesson")) ||
    /^\/templates\/3-NameItems-tmpl\/(cat|dog)\.jpg$/.test(image) ||
    image === "/templates/1-SortItems-tmpl/imageItem.jpg"
  );
}
