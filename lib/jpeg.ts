/**
 * Checks that these bytes really are a JPEG photo, and returns it without its hidden details, such as where it was taken.
 * Null if they aren't. Only the parts needed to draw the picture are kept.
 */
export function cleanJpeg(from: Uint8Array): Uint8Array<ArrayBuffer> | null {
  if (from[0] !== 0xff || from[1] !== 0xd8) return null;
  const keep: Uint8Array[] = [from.subarray(0, 2)];
  let at = 2;
  let size = false;
  let picture = false;
  while (at < from.length) {
    if (from[at] !== 0xff) return null;
    while (from[at + 1] === 0xff) at++;
    const marker = from[at + 1];
    if (marker === 0xd9) {
      if (!size || !picture) return null;
      // Anything after the end, such as a second copy of the photo, is left out.
      return new Uint8Array(Buffer.concat([...keep, from.subarray(at, at + 2)]));
    }
    const length = (from[at + 2] << 8) | from[at + 3];
    let end = at + 2 + length;
    if (!(length >= 2) || end > from.length) return null;
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      const [height, width] = [(from[at + 5] << 8) | from[at + 6], (from[at + 7] << 8) | from[at + 8]];
      if (!height || !width) return null;
      size = true;
    }
    if (marker === 0xda) {
      picture = true;
      // The picture itself runs until the next real marker.
      while (end < from.length && !(from[end] === 0xff && from[end + 1] !== 0 && !(from[end + 1] >= 0xd0 && from[end + 1] <= 0xd7))) end++;
    }
    // Of the optional parts, only the basic header, the colour profile and Adobe's colour setting change how it looks.
    const colours = marker === 0xe2 && Buffer.from(from.subarray(at + 4, at + 15)).toString("latin1") === "ICC_PROFILE";
    const optional = (marker >= 0xe0 && marker <= 0xef) || marker === 0xfe;
    if (!optional || marker === 0xe0 || marker === 0xee || colours) keep.push(from.subarray(at, end));
    at = end;
  }
  return null;
}
