import { describe, expect, it } from 'vitest';
import { jsonFormat } from '../../src/tools/json-format';
import { ToolError } from '../../src/types';
import { abortedContext, makeContext, outputText, toolFile } from '../helpers/context';

const MESSY = '{"b":2,"a":{"d":4,"c":[3,1]}}';

describe('json-format run()', () => {
  it('pretty-prints pasted JSON with two spaces by default', async () => {
    const { context } = makeContext({ text: MESSY });
    const result = await jsonFormat.run(context);
    expect(result.files).toHaveLength(1);
    expect(outputText(result.files[0]!.bytes)).toBe(
      '{\n  "b": 2,\n  "a": {\n    "d": 4,\n    "c": [\n      3,\n      1\n    ]\n  }\n}\n',
    );
    expect(result.files[0]!.mimeType).toBe('application/json');
    expect(result.preview?.kind).toBe('text');
  });

  it('reads a dropped file in preference to pasted text', async () => {
    const { context } = makeContext({
      source: [toolFile('data.json', '{"from":"file"}', 'application/json')],
      text: '{"from":"textarea"}',
    });
    const result = await jsonFormat.run(context);
    expect(outputText(result.files[0]!.bytes)).toContain('"from": "file"');
    expect(result.files[0]!.name).toBe('data-formatted.json');
  });

  it('names the output after the pasted text when no file is given', async () => {
    const { context } = makeContext({ text: '{"a":1}' });
    const result = await jsonFormat.run(context);
    expect(result.files[0]!.name).toBe('formatted-formatted.json');
  });

  it('minifies without any whitespace or trailing newline', async () => {
    const { context } = makeContext({ text: MESSY, indent: 'minify' });
    const result = await jsonFormat.run(context);
    expect(outputText(result.files[0]!.bytes)).toBe(MESSY);
  });

  it('indents with four spaces and with a tab', async () => {
    const four = await jsonFormat.run(makeContext({ text: '{"a":1}', indent: '4' }).context);
    expect(outputText(four.files[0]!.bytes)).toBe('{\n    "a": 1\n}\n');
    const tab = await jsonFormat.run(makeContext({ text: '{"a":1}', indent: 'tab' }).context);
    expect(outputText(tab.files[0]!.bytes)).toBe('{\n\t"a": 1\n}\n');
  });

  it('sorts object keys recursively when asked', async () => {
    const { context } = makeContext({ text: '{"b":1,"a":{"d":2,"c":3}}', indent: 'minify', sortKeys: true });
    const result = await jsonFormat.run(context);
    expect(outputText(result.files[0]!.bytes)).toBe('{"a":{"c":3,"d":2},"b":1}');
  });

  it('keeps array order while sorting keys', async () => {
    const { context } = makeContext({ text: '{"z":[3,1,2]}', indent: 'minify', sortKeys: true });
    const result = await jsonFormat.run(context);
    expect(outputText(result.files[0]!.bytes)).toBe('{"z":[3,1,2]}');
  });

  it('reports the position of a syntax error', async () => {
    const { context } = makeContext({ text: '{"a": 1,}' });
    await expect(jsonFormat.run(context)).rejects.toBeInstanceOf(ToolError);
    await expect(jsonFormat.run(context)).rejects.toThrow(/not valid JSON.*position/i);
  });

  it('rejects an empty input', async () => {
    const { context } = makeContext({ text: '   ' });
    await expect(jsonFormat.run(context)).rejects.toThrow(/Provide some JSON/);
  });

  it('rejects an indent option that is not offered', async () => {
    const { context } = makeContext({ text: '{}', indent: '8' });
    await expect(jsonFormat.run(context)).rejects.toThrow(/must be one of/);
  });

  it('reports progress and finishes at 1', async () => {
    const { context, progress } = makeContext({ text: MESSY });
    await jsonFormat.run(context);
    expect(progress.length).toBeGreaterThan(0);
    expect(progress.at(-1)).toBe(1);
  });

  it('stops immediately when the run was already cancelled', async () => {
    const { context } = abortedContext({ text: MESSY });
    await expect(jsonFormat.run(context)).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('handles top-level scalars and null', async () => {
    const scalar = await jsonFormat.run(makeContext({ text: '42' }).context);
    expect(outputText(scalar.files[0]!.bytes)).toBe('42\n');
    const nul = await jsonFormat.run(makeContext({ text: 'null', indent: 'minify' }).context);
    expect(outputText(nul.files[0]!.bytes)).toBe('null');
  });
});
