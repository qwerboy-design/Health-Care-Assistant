import { describe, expect, it } from 'vitest';
import { ocrScales, removeTableLines } from '@/lib/reports/browser/ocr-image';
import { cleanOcrText, flagUncertainOcrRows, parseOcrRows } from '@/lib/reports/ocr-review';

const flagged = (first: string, second = first) =>
  flagUncertainOcrRows(parseOcrRows(cleanOcrText(first)), parseOcrRows(cleanOcrText(second)))
    .map((row) => [row.label, row.value, Boolean(row.needsReview)]);

describe('OCR review marks', () => {
  it('leaves a row alone when both readings agree', () => {
    expect(flagged('血紅素 13.8 g/dL 12.0-16.0')).toEqual([['血紅素', '13.8', false]]);
  });

  it.each([
    ['lost decimal in the value', '血紅素 138 g/dL 12.0-16.0'],
    ['leading zero', '肌酸酐 09 mg/dL 06-12'],
    ['unknown unit', 'Glucose 118 mgQL 70-99'],
    ['misread HbA1c percentage', 'HbAlc 54 % 40-56'],
    ['result whose name was misread', '血紅沈 13.8 g/dL 12.0-16.0'],
    ['missing range', 'Glucose 118 mg/dL'],
  ])('marks a %s', (_name, line) => {
    expect(flagged(line)[0][2]).toBe(true);
  });

  it('marks a row the second reading disagrees with, keeping the first value', () => {
    expect(flagged('Glucose 118 mg/dL 70-99', 'Glucose 18 mg/dL 70-99')).toEqual([['Glucose', '118', true]]);
  });

  it('adds a marked row that only the second reading found', () => {
    expect(flagged('Glucose 118 mg/dL 70-99', 'Glucose 118 mg/dL 70-99\nLDL-C 142 mg/dL 0-130'))
      .toEqual([['Glucose', '118', false], ['LDL-C', '142', true]]);
  });

  it('removes stray cell marks', () => {
    expect(cleanOcrText('白血球 6.5 ﹍10^3/uL | 4.0-10.0 _')).toBe('白血球 6.5 10^3/uL 4.0-10.0');
  });
});

describe('OCR image preparation', () => {
  it('enlarges small images only', () => {
    expect(ocrScales(1000, 700)).toEqual({ first: 2, second: 3 });
    expect(ocrScales(4000, 3000).first).toBe(1);
  });

  it('erases a long thin line but keeps short strokes and solid areas', () => {
    const width = 200;
    const height = 100;
    const image = new Uint8ClampedArray(width * height).fill(255);
    image.fill(0, 20 * width, 21 * width);
    image.fill(0, 50 * width + 10, 50 * width + 18);
    for (let y = 70; y < 95; y += 1) image.fill(90, y * width, (y + 1) * width);

    const result = removeTableLines(image, width, height);

    expect(result[20 * width + 100]).toBe(255);
    expect(result[50 * width + 14]).toBe(0);
    expect(result[82 * width + 100]).toBe(90);
  });
});
