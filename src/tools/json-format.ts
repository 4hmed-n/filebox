import { register } from '../registry';
import { ToolError, type ToolPlugin } from '../types';
import { getBooleanOr, getChoiceOr, getOptionalFiles, getTextOrFile, throwIfAborted } from '../lib/values';
import { textResult, withSuffix } from '../lib/result';

const INDENT_OPTIONS = [
  { value: '2', label: '2 spaces' },
  { value: '4', label: '4 spaces' },
  { value: 'tab', label: 'Tab' },
  { value: 'minify', label: 'Minify (no whitespace)' },
] as const;

const INDENT_VALUES: readonly string[] = INDENT_OPTIONS.map((option) => option.value);
const DEFAULT_INDENT = '2';

/** Recursively sort object keys so the output is diff-friendly. */
function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value !== null && typeof value === 'object') {
    const source = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(source).sort()) {
      sorted[key] = sortKeys(source[key]);
    }
    return sorted;
  }
  return value;
}

/**
 * Pretty-print, minify and validate JSON.
 *
 * A syntax error is reported with the position V8 gives us, because that is
 * the single most useful thing a formatter can do.
 */
export const jsonFormat: ToolPlugin = {
  id: 'json-format',
  title: 'JSON formatter',
  category: 'Text & data',
  description:
    'Pretty-print, minify and validate JSON. A syntax error is reported with its position in the input.',
  inputs: [
    {
      type: 'file',
      name: 'source',
      label: 'JSON file',
      accept: 'application/json,.json',
      help: 'Drop a .json file here, or paste the JSON in the box below.',
    },
    {
      type: 'textarea',
      name: 'text',
      label: '…or paste JSON',
      rows: 8,
      placeholder: '{"hello": "world"}',
    },
    {
      type: 'select',
      name: 'indent',
      label: 'Indent',
      options: INDENT_OPTIONS,
      defaultValue: '2',
    },
    {
      type: 'checkbox',
      name: 'sortKeys',
      label: 'Sort object keys alphabetically',
      defaultValue: false,
    },
  ],
  async run(ctx) {
    const source = getTextOrFile(ctx, 'source', 'text', 'some JSON');
    const indentChoice = getChoiceOr(ctx, 'indent', INDENT_VALUES, DEFAULT_INDENT);
    const sort = getBooleanOr(ctx, 'sortKeys', false);
    throwIfAborted(ctx.signal);

    let parsed: unknown;
    try {
      parsed = JSON.parse(source);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new ToolError(`This is not valid JSON: ${message}`);
    }
    throwIfAborted(ctx.signal);

    const value = sort ? sortKeys(parsed) : parsed;
    const indent = indentChoice === 'tab' ? '\t' : indentChoice === 'minify' ? '' : Number(indentChoice);
    const output = JSON.stringify(value, null, indent);
    const trailingNewline = indent === '' ? '' : '\n';
    const text = `${output}${trailingNewline}`;

    const fileName = withSuffix(getOptionalFiles(ctx, 'source')[0]?.name ?? 'formatted', '-formatted', 'json');

    const bytesIn = new TextEncoder().encode(source).length;
    const bytesOut = new TextEncoder().encode(text).length;
    ctx.onProgress(1, 'Done');

    return textResult({
      text,
      outputName: fileName,
      mimeType: 'application/json',
      summary: `Formatted ${bytesIn.toLocaleString('en-US')} B of JSON into ${bytesOut.toLocaleString('en-US')} B (${indentChoice === 'minify' ? 'minified' : `indent ${indentChoice}`}).`,
    });
  },
};

register(jsonFormat);
