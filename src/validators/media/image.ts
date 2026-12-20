import sharp from "sharp";

const maxBytes = 5 * 1024 * 1024;
const allowedFormats = ["jpeg", "png", "webp"];

/** Bound the stream even when the request omits or understates Content-Length. */
async function readImage(request: Request) {
  if (!request.body || Number(request.headers.get("content-length")) > maxBytes) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

/** Decode before upload and strip metadata, including location, by re-encoding. */
export async function validateImage(request: Request) {
  const mime = request.headers.get("content-type");
  if (!allowedFormats.some((format) => mime === "image/" + format)) return null;
  try {
    const bytes = await readImage(request);
    if (!bytes?.length) return null;
    const image = sharp(bytes, { limitInputPixels: 25000000, failOn: "warning" });
    const metadata = await image.metadata();
    if (mime !== "image/" + metadata.format || (metadata.pages ?? 1) > 1) return null;
    const output = await image.rotate().webp().toBuffer();
    return output.length <= maxBytes ? output : null;
  } catch {
    return null;
  }
}
