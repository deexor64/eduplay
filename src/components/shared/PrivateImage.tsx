"use client";

import { useParams } from "next/navigation";
import { useEffect, useState, type ComponentProps } from "react";
import { accessToken } from "@/lib/supabaseBrowser";

type Props = Omit<ComponentProps<"img">, "src"> & { src: string; alt: string; photo?: boolean };

/** Keep bearer tokens out of image URLs, browser caches and saved answers. */
export default function PrivateImage({ src, photo, alt, ...props }: Props) {
  const { progressID, activityID } = useParams();
  const record = progressID ?? activityID;
  const [image, setImage] = useState<{ reference: string; url: string }>();
  const fallback = photo ? "/images/avatar.png" : undefined;
  const bundled = /^\/templates\/[\w-]+\/[\w.-]+$/.test(src);
  const localPreview = photo && /^data:image\/(png|jpeg|webp);base64,/.test(src);

  useEffect(() => {
    if (
      typeof src !== "string" ||
      !(photo
        ? src.startsWith("profile/")
        : src.startsWith("lesson/") || src.startsWith("picture/"))
    )
      return;
    let url: string | undefined;
    const controller = new AbortController();
    async function load() {
      const params = new URLSearchParams({ reference: src });
      if (typeof record === "string") params.set("record", record);
      const response = await fetch("/api/media?" + params, {
        headers: { Authorization: "Bearer " + (await accessToken()) },
        signal: controller.signal,
      });
      if (!response.ok) return;
      const blob = await response.blob();
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(blob);
      setImage({ reference: src, url });
    }
    load().catch(() => {
      if (!controller.signal.aborted) setImage(undefined);
    });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [src, record, photo]);

  const resolved = bundled || localPreview ? src : image?.reference === src ? image.url : fallback;
  return <img {...props} alt={alt} src={resolved} />;
}
