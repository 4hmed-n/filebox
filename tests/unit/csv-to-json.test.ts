import { describe, expect, it } from 'vitest';
import { csvToJson } from '../../src/tools/csv-to-json';
import { ToolError } from '../../src/types';
import { abortedContext, makeContext, outputText, toolFile } from '../helpers/context';

const BASIC = 'name,age\nAda,36\nGrace,45';

describe('csv-to-json run()', () => {
  it('converts a header + rows file into an array of objects', async () => {
    const { context } = makeContext({
      source: [toolFile('people.csv', BASIC, 'text/csv')],
      delimiter: 'auto',
      header: true,
      trim: true,
      numbers: true,
      shape: 'objects',
    });
    const result = await csvToJson.run(context);
    expect(result.files[0]!.name).toBe('people.json');
    expect(result.files[0]!.mimeType).toBe('application/json');
    expect(JSON.parse(outputText(result.files[0]!.bytes))).toEqual([
      { name: 'Ada', age: 36 },
      { name: 'Grace', age: 45 },
    ]);
    expect(result.summary).toContain('2 rows');
  });

  it('uses the plugin defaults when no options are supplied', async () => {
    const { context } = makeContext({ text: BASIC });
    const result = await csvToJson.run(context);
    expect(JSON.parse(outputText(result.files[0]!.bytes))).toEqual([
      { name: 'Ada', age: 36 },
      { name: 'Grace', age: 45 },
    ]);
  });

  it('reads a dropped file in preference to pasted text', async () => {
    const { context } = makeContext({
      source: [toolFile('a.csv', 'x\n1', 'text/csv')],
      text: 'y\n2',
    });
    const result = await csvToJson.run(context);
    expect(JSON.parse(outputText(result.files[0]!.bytes))).toEqual([{ x: 1 }]);
  });

  it('keeps numbers as strings when asked', async () => {
    const { context } = makeContext({ text: BASIC, numbers: false });
    const result = await csvToJson.run(context);
    expect(JSON.parse(outputText(result.files[0]!.bytes))).toEqual([
      { name: 'Ada', age: '36' },
      { name: 'Grace', age: '45' },
    ]);
  });

  it('keeps whitespace when trimming is off', async () => {
    const { context } = makeContext({ text: 'a,b\n 1 , 2 ', trim: false, numbers: false });
    const result = await csvToJson.run(context);
    expect(JSON.parse(outputText(result.files[0]!.bytes))).toEqual([{ a: ' 1 ', b: ' 2 ' }]);
  });

  it('generates column names when there is no header row', async () => {
    const { context } = makeContext({ text: '1,2\n3,4', header: false });
    const result = await csvToJson.run(context);
    expect(JSON.parse(outputText(result.files[0]!.bytes))).toEqual([
      { column_1: 1, column_2: 2 },
      { column_1: 3, column_2: 4 },
    ]);
  });

  it('emits arrays and keeps the header row', async () => {
    const { context } = makeContext({ text: BASIC, shape: 'arrays' });
    const result = await csvToJson.run(context);
    expect(JSON.parse(outputText(result.files[0]!.bytes))).toEqual([
      ['name', 'age'],
      ['Ada', 36],
      ['Grace', 45],
    ]);
  });

  it('keeps quoted commas, newlines and escaped quotes', async () => {
    const csv = 'id,note\n1,"a, b"\n2,"line1\nline2"\n3,"say ""hi"""';
    const { context } = makeContext({ text: csv });
    const result = await csvToJson.run(context);
    expect(JSON.parse(outputText(result.files[0]!.bytes))).toEqual([
      { id: 1, note: 'a, b' },
      { id: 2, note: 'line1\nline2' },
      { id: 3, note: 'say "hi"' },
    ]);
  });

  it('de-duplicates repeated headers and names empty ones', async () => {
    const { context } = makeContext({ text: 'a,a,\n1,2,3' });
    const result = await csvToJson.run(context);
    expect(JSON.parse(outputText(result.files[0]!.bytes))).toEqual([{ a: 1, a_2: 2, column_3: 3 }]);
  });

  it('pads short rows with null and keeps extra columns', async () => {
    const { context } = makeContext({ text: 'a,b\n1\n2,3,4' });
    const result = await csvToJson.run(context);
    expect(JSON.parse(outputText(result.files[0]!.bytes))).toEqual([
      { a: 1, b: null, column_3: null },
      { a: 2, b: 3, column_3: 4 },
    ]);
  });

  it('honours an explicit delimiter', async () => {
    const { context } = makeContext({ text: 'a;b\n1;2', delimiter: ';' });
    const result = await csvToJson.run(context);
    expect(JSON.parse(outputText(result.files[0]!.bytes))).toEqual([{ a: 1, b: 2 }]);
  });

  it('accepts the tab delimiter alias', async () => {
    const { context } = makeContext({ text: 'a\tb\n1\t2', delimiter: 'tab' });
    const result = await csvToJson.run(context);
    expect(JSON.parse(outputText(result.files[0]!.bytes))).toEqual([{ a: 1, b: 2 }]);
  });

  it('rejects an unknown delimiter', async () => {
    const { context } = makeContext({ text: BASIC, delimiter: ':' });
    await expect(csvToJson.run(context)).rejects.toThrow(/must be one of/);
  });

  it('rejects empty input', async () => {
    const { context } = makeContext({ text: '\n\n' });
    await expect(csvToJson.run(context)).rejects.toBeInstanceOf(ToolError);
    await expect(csvToJson.run(context)).rejects.toThrow(/Provide some CSV/);
  });

  it('turns an unterminated quote into a tool error', async () => {
    const { context } = makeContext({ text: 'a,b\n1,"oops' });
    await expect(csvToJson.run(context)).rejects.toBeInstanceOf(ToolError);
    await expect(csvToJson.run(context)).rejects.toThrow(/Unterminated quoted field/);
  });

  it('rejects a missing input', async () => {
    const { context } = makeContext({});
    await expect(csvToJson.run(context)).rejects.toThrow(/Provide some CSV/);
  });

  it('reports progress and finishes at 1', async () => {
    const { context, progress } = makeContext({ text: BASIC });
    await csvToJson.run(context);
    expect(progress.length).toBeGreaterThan(1);
    expect(progress.at(-1)).toBe(1);
  });

  it('stops when the run was already cancelled', async () => {
    const { context } = abortedContext({ text: BASIC });
    await expect(csvToJson.run(context)).rejects.toMatchObject({ name: 'AbortError' });
  });
});
