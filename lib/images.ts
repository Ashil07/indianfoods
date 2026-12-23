import type { ImageFiles } from "@/lib/data/types";

const MAIN_SIZE = 800;
const THUMB_SIZE = 300;
const MAX_FILE_BYTES = 30 * 1024 * 1024;

/** A problem with a chosen picture, in words to show beside the upload button. */
export class ImageError extends Error {}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

async function resize(source: ImageBitmap | HTMLImageElement, width: number, height: number, longest: number) {
  const scale = Math.min(1, longest / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new ImageError("This browser couldn't prepare the image. Try another browser.");
  context.imageSmoothingQuality = "high";
  // White behind see-through pictures, because the JPEG fallback has no transparency.
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  const webp = await toBlob(canvas, "image/webp", 0.82);
  // Older iPhones can't write WebP and hand back a large PNG instead.
  const blob = webp?.type === "image/webp" ? webp : await toBlob(canvas, "image/jpeg", 0.82);
  if (!blob) throw new ImageError("This image couldn't be prepared. Try another one.");
  return blob;
}

async function open(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if ("createImageBitmap" in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      // Some browsers can show a format that createImageBitmap can't read, so try the other way.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } catch {
    throw new ImageError(
      /hei[cf]/i.test(file.type + file.name)
        ? "This browser can't open HEIC photos. Choose a JPG or PNG instead."
        : "This file isn't an image that can be opened. Choose a JPG, PNG or WebP.",
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Shrinks a photo to a main image (800 px) and a thumbnail (300 px). */
export async function prepareImage(file: File): Promise<ImageFiles> {
  if (file.size > MAX_FILE_BYTES) throw new ImageError("This image is over 30 MB. Choose a smaller one.");
  const source = await open(file);
  const width = "naturalWidth" in source ? source.naturalWidth : source.width;
  const height = "naturalHeight" in source ? source.naturalHeight : source.height;
  if (!width || !height) throw new ImageError("This image is empty. Choose another one.");
  const main = await resize(source, width, height, MAIN_SIZE);
  const thumb = await resize(source, width, height, THUMB_SIZE);
  if ("close" in source) source.close();
  return { main, thumb };
}
