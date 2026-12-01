/**
 * Photos of a machine: made small enough to keep, before they leave the phone.
 *
 * A phone photo is 3 to 8 MB; a pod is not a photo library, and the list
 * would fetch every one of them. So each is redrawn to at most `MAX_EDGE`
 * pixels on its long side and saved as JPEG, about 200 to 400 KB, which is
 * still enough to read a nameplate. `createImageBitmap` also applies the
 * EXIF rotation, so a portrait photo stays upright.
 */
export const MAX_EDGE = 1600;
export const JPEG_QUALITY = 0.85;

/** The size an image of `width` × `height` is drawn at: never larger than it was. */
export function fitWithin(width: number, height: number, max = MAX_EDGE): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** The photo, resized and as JPEG. Falls back to the original file when the browser can't decode it. */
export async function shrinkPhoto(file: Blob): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const { width, height } = fitWithin(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const g = canvas.getContext("2d");
    if (!g) throw new Error("no 2d context");
    g.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY));
    if (!blob) throw new Error("toBlob gave nothing");
    return blob;
  } catch (err) {
    // HEIC on a browser that can't read it, say: keep the original rather than lose the photo.
    console.warn("Could not shrink the photo, keeping it as it is", err);
    return file;
  }
}
