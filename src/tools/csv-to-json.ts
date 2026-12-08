import { register } from '../registry';
import { ToolError, type ToolPlugin } from '../types';
import { CsvParseError, detectDelimiter, parseCsv, parseNumberish } from '../lib/csv';
import { getBooleanOr, getChoiceOr, getOptionalFiles, getTextOrFile, throwIfAborted } from '../lib/values';
import { textResult, withSuffix } from '../lib/result';

const DELIMITER_OPTIONS = [
  { value: 'auto', label: 'Detect automatically' },
  { value: ',', label: 'Comma (,)' },
  { value: ';', label: 'Semicolon (;)' },
  { value: 'tab', label: 'Tab' },
  { value: '|', label: 'Pipe (|)' },
] as const;

const SHAPE_OPTIONS = [
  { value: 'objects', label: 'Array of objects (first row is the header)' },
  { value: 'arrays', label: 'Array of arrays (header row kept)' },
] as const;

const DELIMITER_VALUES: readonly string[] = DELIMITER_OPTIONS.map((option) => option.value);
const SHAPE_VALUES: readonly string[] = SHAPE_OPTIONS.map((option) => option.value);

/** Make header names unique and give unnamed columns a stable name. */
function normaliseHeaders(raw: readonly string[], width: number): string[] {
  const headers: string[] = [];
  const seen = new Map<string, number>();
  for (let index = 0; index < width; index += 1) {
    const base = (raw[index] ?? '').trim() || `column_${index + 1}`;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    headers.push(count === 0 ? base : `${base}_${count + 1}`);
  }
  return headers;
}

export const csvToJson: ToolPlugin = {
  id: 'csv-to-json',
  title: 'CSV to JSON',
  category: 'Text & data',
  description:
    'Convert CSV to JSON. Handles quoted fields, embedded commas and newlines, escaped quotes, CRLF or LF rows and duplicate or missing headers.',
  inputs: [
    {
      type: 'file',
      name: 'source',
      label: 'CSV file',
      accept: 'text/csv,.csv,.tsv,.txt',
      help: 'Drop a .csv file here, or paste the CSV in the box below.',
    },
    {
      type: 'textarea',
      name: 'text',
      label: '…or paste CSV',
      rows: 8,
      placeholder: 'name,age\nAda,36\nGrace,45',
    },
    {
      type: 'select',
      name: 'delimiter',
      label: 'Delimiter',
      options: DELIMITER_OPTIONS,
      defaultValue: 'auto',
    },
    {
      type: 'checkbox',
      name: 'header',
      label: 'First row is a header',
      defaultValue: true,
    },
    {
      type: 'checkbox',
      name: 'trim',
      label: 'Trim whitespace around fields',
      defaultValue: true,
    },
    {
      type: 'checkbox',
      name: 'numbers',
      label: 'Convert numeric fields to numbers',
      defaultValue: true,
    },
    {
      type: 'select',
      name: 'shape',
      label: 'Output shape',
      options: SHAPE_OPTIONS,
      defaultValue: 'objects',
    },
  ],
  async run(ctx) {
    const source = getTextOrFile(ctx, 'source', 'text', 'some CSV');
    const delimiterChoice = getChoiceOr(ctx, 'delimiter', DELIMITER_VALUES, 'auto');
    const hasHeader = getBooleanOr(ctx, 'header', true);
    const trim = getBooleanOr(ctx, 'trim', true);
    const numbers = getBooleanOr(ctx, 'numbers', true);
    const shape = getChoiceOr(ctx, 'shape', SHAPE_VALUES, 'objects');
    throwIfAborted(ctx.signal);

    const delimiter = delimiterChoice === 'auto' ? detectDelimiter(source) : delimiterChoice === 'tab' ? '\t' : delimiterChoice;

    let rows: string[][];
    try {
      rows = parseCsv(source, delimiter);
    } catch (error) {
      if (error instanceof CsvParseError) throw new ToolError(error.message);
      throw error;
    }
    if (rows.length === 0) {
      throw new ToolError('No rows found. The input is empty or contains only blank lines.');
    }
    ctx.onProgress(0.5, 'Parsed CSV');
    throwIfAborted(ctx.signal);

    const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
    const clean = (value: string): string | number => {
      const trimmed = trim ? value.trim() : value;
      return numbers ? parseNumberish(trimmed) : trimmed;
    };

    let json: unknown;
    let dataRows: number;
    if (shape === 'arrays') {
      json = rows.map((row) => {
        const padded = [...row];
        while (padded.length < width) padded.push('');
        return padded.map(clean);
      });
      dataRows = rows.length;
    } else {
      const headers = normaliseHeaders(hasHeader ? (rows[0] ?? []) : [], width);
      const body = hasHeader ? rows.slice(1) : rows;
      json = body.map((row) => {
        const record: Record<string, string | number | null> = {};
        for (let index = 0; index < width; index += 1) {
          const value = row[index];
          record[headers[index]!] = value === undefined ? null : clean(value);
        }
        return record;
      });
      dataRows = body.length;
    }
    ctx.onProgress(0.9, 'Building JSON');
    throwIfAborted(ctx.signal);

    const text = `${JSON.stringify(json, null, 2)}\n`;
    ctx.onProgress(1, 'Done');

    return textResult({
      text,
      outputName: withSuffix(getOptionalFiles(ctx, 'source')[0]?.name ?? 'converted', '', 'json'),
      mimeType: 'application/json',
      summary: `Converted ${dataRows} row${dataRows === 1 ? '' : 's'} × ${width} column${width === 1 ? '' : 's'} (delimiter ${delimiter === '\t' ? 'tab' : `"${delimiter}"`}).`,
    });
  },
};

register(csvToJson);
