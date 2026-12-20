import { accessToken } from "@/lib/supabaseBrowser";
import type { Category } from "@/services/media/references";

/** Map editor placeholders to durable private references. */
export default function useFileStoreUploader(category: Category = "lesson") {
  return async function uploadFiles(files: Map<string, File>) {
    const references = new Map<string, string>();
    for (const [placeholder, file] of files) {
      const response = await fetch("/api/media?category=" + category, {
        method: "POST",
        headers: { Authorization: "Bearer " + (await accessToken()) },
        body: file,
      });
      if (!response.ok) throw new Error("Image upload failed");
      references.set(placeholder, (await response.json()).reference);
    }
    return references;
  };
}
