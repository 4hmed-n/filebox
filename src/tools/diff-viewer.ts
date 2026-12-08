import { register } from '../registry';
import { ToolError, type ToolPlugin } from '../types';
import { getTextOrFile, throwIfAborted } from '../lib/values';
import { textResult } from '../lib/result';
import { diffText, formatUnified } from '../lib/diff';

const FORMAT_OPTIONS = [
  { value: 'unified', label: 'Unified diff (+/- lines)' },
  { value: 'plain', label: 'Side-by-side text' },
] as const;

const FORMAT_VALUES: readonly string[] = FORMAT_OPTIONS.map((o) => o.value);

/**
 * Diff viewer: compare two pieces of text line by line.
 *
 * Accepts either two pasted texts or two dropped files. Produces a unified diff
 * (the standard +/- format) or a plain side-by-side comparison.
 */
export const diffViewer: ToolPlugin = {
  id: 'diff-viewer',
  title: 'Diff viewer',
  category: 'Text & data',
  description:
    'Compare two pieces of text line by line. Drop two files or paste two texts. Shows a unified diff with additions and deletions highlighted.',
  inputs: [
    {
      type: 'file',
      name: 'oldFile',
      label: 'Old file',
      accept: 'text/*,.txt,.md,.js,.ts,.json,.csv,.html,.css,.xml,.yaml,.yml',
      help: 'Drop the original file here, or paste the old text below.',
    },
    {
      type: 'textarea',
      name: 'oldText',
      label: '…or paste the old text',
      rows: 6,
      placeholder: 'original text…',
    },
    {
      type: 'file',
      name: 'newFile',
      label: 'New file',
      accept: 'text/*,.txt,.md,.js,.ts,.json,.csv,.html,.css,.xml,.yaml,.yml',
      help: 'Drop the modified file here, or paste the new text below.',
    },
    {
      type: 'textarea',
      name: 'newText',
      label: '…or paste the new text',
      rows: 6,
      placeholder: 'modified text…',
    },
    {
      type: 'select',
      name: 'format',
      label: 'Output format',
      options: FORMAT_OPTIONS,
      defaultValue: 'unified',
    },
  ],
  async run(ctx) {
    const oldText = getTextOrFile(ctx, 'oldFile', 'oldText', 'the old text');
    const newText = getTextOrFile(ctx, 'newFile', 'newText', 'the new text');
    const format = ctx.values['format'];
    const formatChoice = typeof format === 'string' && FORMAT_VALUES.includes(format) ? format : 'unified';
    throwIfAborted(ctx.signal);

    if (oldText === newText) {
      throw new ToolError('Both inputs are identical — there is nothing to diff.');
    }

    const result = diffText(oldText, newText);
    throwIfAborted(ctx.signal);
    ctx.onProgress(0.7, 'Formatting output');

    let output: string;
    let previewKind: 'text' | 'diff' = 'text';
    if (formatChoice === 'unified') {
      const oldName = (ctx.values['oldFile'] as Array<{ name: string }> | undefined)?.[0]?.name ?? 'old';
      const newName = (ctx.values['newFile'] as Array<{ name: string }> | undefined)?.[0]?.name ?? 'new';
      output = formatUnified(result, oldName, newName);
      previewKind = 'diff';
    } else {
      const oldLines = oldText.split(/\r\n|\r|\n/);
      const newLines = newText.split(/\r\n|\r|\n/);
      const width = Math.max(
        ...oldLines.map((l) => l.length),
        ...newLines.map((l) => l.length),
        40,
      );
      const pad = (s: string): string => s + ' '.repeat(Math.max(0, width - s.length));
      const rows: string[] = [`${pad('OLD')}  |  NEW`, `${'─'.repeat(width)}  |  ${'─'.repeat(width)}`];
      const maxLen = Math.max(oldLines.length, newLines.length);
      for (let i = 0; i < maxLen; i += 1) {
        const o = oldLines[i] ?? '';
        const n = newLines[i] ?? '';
        rows.push(`${pad(o)}  |  ${n}`);
      }
      output = rows.join('\n') + '\n';
    }

    ctx.onProgress(1, 'Done');

    const oldName = (ctx.values['oldFile'] as Array<{ name: string }> | undefined)?.[0]?.name ?? 'old';
    const newName = (ctx.values['newFile'] as Array<{ name: string }> | undefined)?.[0]?.name ?? 'new';
    const outputName = `${oldName}_vs_${newName}.diff`;

    return textResult({
      text: output,
      outputName,
      mimeType: 'text/plain',
      summary: `${result.additions} addition${result.additions === 1 ? '' : 's'}, ${result.deletions} deletion${result.deletions === 1 ? '' : 's'}.`,
      previewKind,
    });
  },
};

register(diffViewer);
