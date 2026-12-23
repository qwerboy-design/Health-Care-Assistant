import { isKnownReportUnit, normalizeReportLabel, normalizeReportText } from '@/lib/reports/normalize';
import { parseExtractedRows, type ParsedExtractedRow } from '@/lib/reports/parser';

/** Removes stray marks tesseract reads between table cells, before rows are parsed. */
export function cleanOcrText(text: string): string {
  return text
    .split(/\r?\n/u)
    .map((line) => normalizeReportText(line)
      .replace(/(^|\s)[_|]+/gu, '$1')
      .replace(/[_|]+(?=\s|$)/gu, '')
      .replace(/\bHbA[lI]c\b/gu, 'HbA1c')
      .replace(/ {2,}/gu, ' ')
      .trim())
    .join('\n');
}

const RESULT_CELLS = /^(.+?)\s+([<>]?\d+(?:\.\d+)?)\s+(\S+)\s+(\d+(?:\.\d+)?\s*[-~]\s*\d+(?:\.\d+)?)$/u;

/**
 * Parses OCR text without losing results whose name was misread: a line that still has a value, a
 * known unit and a range is kept, marked for review, instead of being dropped as unrecognised.
 */
export function parseOcrRows(text: string): ParsedExtractedRow[] {
  const rows: ParsedExtractedRow[] = [];
  const usedIds = new Set<string>();
  for (const line of text.split('\n')) {
    const cells = line.match(RESULT_CELLS);
    const parsed = parseExtractedRows(line);
    const found: ParsedExtractedRow[] = parsed.length || !cells || !isKnownReportUnit(cells[3]) ? parsed : [{
      id: 'unrecognised', label: cells[1], value: cells[2], unit: cells[3], referenceRange: cells[4],
      originalFlag: '', confirmed: false, needsReview: true, rawText: line,
    }];
    for (const row of found) {
      const base = row.id.replace(/^(?:manual_\d+|unrecognised)$/u, `manual_${rows.length + 1}`);
      let id = base;
      for (let copy = 2; usedIds.has(id); copy += 1) id = `${base}_${copy}`;
      usedIds.add(id);
      rows.push({ ...row, id });
    }
  }
  return rows;
}

function numbersIn(value: string): string[] {
  return value.match(/\d+(?:[.,]\d+)?/gu) ?? [];
}

/** A lost decimal point leaves "09" for 0.9, or a whole number beside a decimal range. */
function looksLikeLostDecimal(row: ParsedExtractedRow): boolean {
  const value = numbersIn(row.value);
  const range = numbersIn(row.referenceRange);
  if ([...value, ...range].some((number) => /^0\d/u.test(number))) return true;
  // HbA1c in percent cannot reach 20, so "54 %" is a misread 5.4 even when the range lost its point too.
  if (/hba1c/iu.test(row.label) && row.unit === '%' && value.some((number) => Number(number) >= 20)) return true;
  return value.some((number) => !/[.,]/u.test(number)) && range.some((number) => /[.,]/u.test(number));
}

/**
 * Marks OCR rows a person should look at first: possible lost decimals, unknown units, missing
 * cells, and any row that a second OCR pass at another size read differently. Rows only the second
 * pass found are added, also marked. Values are never changed.
 */
export function flagUncertainOcrRows(rows: ParsedExtractedRow[], secondPass: ParsedExtractedRow[]): ParsedExtractedRow[] {
  const flagged = rows.map((row) => {
    const label = normalizeReportLabel(row.label);
    const confirmed = secondPass.some((other) => normalizeReportLabel(other.label) === label
      && other.value === row.value
      && other.referenceRange === row.referenceRange);
    const uncertain = !confirmed
      || looksLikeLostDecimal(row)
      || !row.referenceRange
      || (row.unit !== '' && !isKnownReportUnit(row.unit));
    return uncertain ? { ...row, needsReview: true as const } : row;
  });

  const usedIds = new Set(rows.map((row) => row.id));
  const missed = secondPass.filter((other) => other.value && !rows.some((row) =>
    normalizeReportLabel(row.label) === normalizeReportLabel(other.label)
    || (row.value === other.value && row.referenceRange === other.referenceRange)));
  return [...flagged, ...missed.map((row) => {
    let id = row.id;
    for (let copy = 2; usedIds.has(id); copy += 1) id = `${row.id}_${copy}`;
    usedIds.add(id);
    return { ...row, id, needsReview: true as const };
  })];
}
