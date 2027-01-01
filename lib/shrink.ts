import { MAX_RECEIPT_BYTES } from "./options";

const LONGEST = 1600;

/**
 * A smaller copy of a photo, made on the phone. Drawing it again leaves out everything hidden in the file, such as where
 * it was taken.
 */
export async function shrinkPhoto(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await new Promise((resolve, reject) => Object.assign(image, { onload: resolve, onerror: reject }));
    const scale = Math.min(1, LONGEST / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const pen = canvas.getContext("2d")!;
    // Otherwise a see-through screenshot would turn black.
    pen.fillStyle = "#fff";
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.imageSmoothingQuality = "high";
    pen.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.82, 0.6]) {
      const made = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      if (made && made.size <= MAX_RECEIPT_BYTES) return made;
    }
  } catch {
    // Not a picture, or a kind that this phone can't read.
  } finally {
    URL.revokeObjectURL(url);
  }
  throw new Error("That file can’t be read as a photo. Try another one, or take a screenshot of it.");
}
