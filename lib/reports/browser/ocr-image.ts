/** Image preparation for OCR. Works on greyscale pixels so it can be tested without a browser. */

const TARGET_LONG_SIDE = 2000;
const MAX_LONG_SIDE = 4500;
const LINE_CONTRAST = 40;
const LINE_GAP = 3;

/** Small screenshots are enlarged; tesseract loses decimal points in small text. */
export function ocrScales(width: number, height: number): { first: number; second: number } {
  const longSide = Math.max(width, height);
  const first = Math.min(3, Math.max(1, TARGET_LONG_SIDE / longSide));
  return { first, second: longSide * first * 1.5 <= MAX_LONG_SIDE ? first * 1.5 : first * 0.75 };
}

export function toGreyscale(rgba: Uint8ClampedArray): Uint8ClampedArray {
  const grey = new Uint8ClampedArray(rgba.length / 4);
  for (let index = 0; index < grey.length; index += 1) {
    const offset = index * 4;
    const alpha = rgba[offset + 3] / 255;
    const luminance = rgba[offset] * 0.299 + rgba[offset + 1] * 0.587 + rgba[offset + 2] * 0.114;
    grey[index] = luminance * alpha + 255 * (1 - alpha);
  }
  return grey;
}

/**
 * Erases table borders, which otherwise make tesseract drop whole rows. A border is a long thin run
 * that is darker than the pixels on both sides, so shadows and dark backgrounds are left alone.
 */
export function removeTableLines(source: Uint8ClampedArray, width: number, height: number): Uint8ClampedArray {
  const result = source.slice();
  const reach = Math.max(3, Math.round(Math.min(width, height) * 0.005));

  const erase = (lineCount: number, lineLength: number, along: number, across: number, minimumRun: number) => {
    for (let line = reach; line < lineCount - reach; line += 1) {
      let start = -1;
      let last = -1;
      for (let position = 0; position <= lineLength; position += 1) {
        const index = line * across + position * along;
        const isLine = position < lineLength
          && source[index] + LINE_CONTRAST < Math.min(source[index - reach * across], source[index + reach * across]);
        if (isLine) {
          if (start < 0) start = position;
          last = position;
        } else if (start >= 0 && (position === lineLength || position - last > LINE_GAP)) {
          if (last - start >= minimumRun) {
            for (let target = start; target <= last; target += 1) {
              const pixel = line * across + target * along;
              result[pixel] = Math.max(source[pixel - reach * across], source[pixel + reach * across]);
            }
          }
          start = -1;
        }
      }
    }
  };

  erase(height, width, 1, width, width * 0.08);
  erase(width, height, width, 1, height * 0.12);
  return result;
}
