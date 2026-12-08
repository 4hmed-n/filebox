/**
 * A small RFC 4180 CSV parser, written by hand so filebox needs no CSV
 * dependency.
 *
 * Supported:
 *  - quoted fields containing the delimiter, CR, LF or a doubled quote (`""`)
 *  - rows separated by CRLF, LF or a bare CR
 *  - a UTF-8 BOM at the start of the file
 *
 * Deliberate choices (documented in the README):
 *  - a field that starts with a quote is quoted; a quote in the middle of an
 *    unquoted field is treated as an ordinary character
 *  - blank lines are skipped, but a line holding a single *quoted* empty field
 *    (`""`) is kept, because that is data
 *  - an unterminated quote is an error, not a silent truncation
 */

export class CsvParseError extends Error {
  override readonly name = 'CsvParseError';
  readonly line: number;

  constructor(message: string, line: number) {
    super(`${message} (line ${line})`);
    this.line = line;
  }
}

export const CSV_DELIMITERS = [',', ';', '\t', '|'] as const;

/** Pick the delimiter that appears most often in the first non-empty line. */
export function detectDelimiter(text: string): string {
  const withoutBom = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const firstLine = withoutBom.split(/\r\n|\r|\n/).find((line) => line.trim().length > 0) ?? '';
  let best = ',';
  let bestCount = -1;
  for (const candidate of CSV_DELIMITERS) {
    let count = 0;
    let inQuotes = false;
    for (const char of firstLine) {
      if (char === '"') inQuotes = !inQuotes;
      else if (!inQuotes && char === candidate) count += 1;
    }
    if (count > bestCount) {
      best = candidate;
      bestCount = count;
    }
  }
  return best;
}

/** Parse CSV text into rows of raw string fields. */
export function parseCsv(text: string, delimiter = ','): string[][] {
  if (delimiter.length !== 1) {
    throw new CsvParseError('The delimiter must be a single character', 1);
  }

  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let rowUsedQuotes = false;
  let quoteStartLine = 1;
  let line = 1;
  let index = text.charCodeAt(0) === 0xfeff ? 1 : 0;

  const pushField = (): void => {
    row.push(field);
    field = '';
  };

  const pushRow = (): void => {
    pushField();
    const blank = row.length === 1 && row[0] === '' && !rowUsedQuotes;
    if (!blank) rows.push(row);
    row = [];
    rowUsedQuotes = false;
  };

  while (index < text.length) {
    const char = text[index]!;

    if (inQuotes) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 2;
          continue;
        }
        inQuotes = false;
        index += 1;
        continue;
      }
      if (char === '\n') line += 1;
      field += char;
      index += 1;
      continue;
    }

    if (char === '"' && field === '') {
      inQuotes = true;
      rowUsedQuotes = true;
      quoteStartLine = line;
      index += 1;
      continue;
    }

    if (char === delimiter) {
      pushField();
      index += 1;
      continue;
    }

    if (char === '\r' || char === '\n') {
      pushRow();
      index += char === '\r' && text[index + 1] === '\n' ? 2 : 1;
      line += 1;
      continue;
    }

    field += char;
    index += 1;
  }

  if (inQuotes) {
    throw new CsvParseError(`Unterminated quoted field starting on line ${quoteStartLine}`, quoteStartLine);
  }
  if (field !== '' || row.length > 0 || rowUsedQuotes) {
    pushRow();
  }

  return rows;
}

const NUMBER_PATTERN = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;

/**
 * Convert a field to a number when it is unambiguously numeric.
 * `007` and `1e999` stay strings so zip codes and oversized values survive.
 */
export function parseNumberish(value: string): string | number {
  if (!NUMBER_PATTERN.test(value)) return value;
  if (value.replace(/[-+.]/g, '').replace(/[eE].*$/, '').length > 15) return value;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : value;
}
