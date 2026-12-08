import { describe, expect, it } from 'vitest';
import { diffViewer } from '../../src/tools/diff-viewer';
import { ToolError } from '../../src/types';
import { abortedContext, makeContext, outputText, toolFile } from '../helpers/context';

describe('diff-viewer run()', () => {
  it('produces a unified diff from two pasted texts', async () => {
    const { context } = makeContext({
      oldText: 'a\nb\nc',
      newText: 'a\nx\nc',
      format: 'unified',
    });
    const result = await diffViewer.run(context);
    const text = outputText(result.files[0]!.bytes);
    expect(text).toContain('--- old');
    expect(text).toContain('+++ new');
    expect(text).toContain('-b');
    expect(text).toContain('+x');
    expect(result.summary).toContain('1 addition');
    expect(result.summary).toContain('1 deletion');
  });

  it('reads files in preference to pasted text', async () => {
    const { context } = makeContext({
      oldFile: [toolFile('old.txt', 'hello', 'text/plain')],
      oldText: 'should be ignored',
      newFile: [toolFile('new.txt', 'world', 'text/plain')],
      format: 'unified',
    });
    const result = await diffViewer.run(context);
    const text = outputText(result.files[0]!.bytes);
    expect(text).toContain('--- old.txt');
    expect(text).toContain('+++ new.txt');
  });

  it('rejects identical inputs', async () => {
    const { context } = makeContext({ oldText: 'same', newText: 'same' });
    await expect(diffViewer.run(context)).rejects.toBeInstanceOf(ToolError);
    await expect(diffViewer.run(context)).rejects.toThrow(/identical/);
  });

  it('rejects missing old text', async () => {
    const { context } = makeContext({ newText: 'something' });
    await expect(diffViewer.run(context)).rejects.toBeInstanceOf(ToolError);
  });

  it('rejects missing new text', async () => {
    const { context } = makeContext({ oldText: 'something' });
    await expect(diffViewer.run(context)).rejects.toBeInstanceOf(ToolError);
  });

  it('produces a side-by-side format when requested', async () => {
    const { context } = makeContext({
      oldText: 'a\nb',
      newText: 'a\nc',
      format: 'plain',
    });
    const result = await diffViewer.run(context);
    const text = outputText(result.files[0]!.bytes);
    expect(text).toContain('OLD');
    expect(text).toContain('NEW');
    expect(text).toContain('b');
    expect(text).toContain('c');
  });

  it('defaults to unified when format is unknown', async () => {
    const { context } = makeContext({
      oldText: 'a',
      newText: 'b',
      format: 'bogus',
    });
    const result = await diffViewer.run(context);
    const text = outputText(result.files[0]!.bytes);
    expect(text).toContain('---');
    expect(text).toContain('+++');
  });

  it('uses a diff preview for unified output', async () => {
    const { context } = makeContext({ oldText: 'a', newText: 'b', format: 'unified' });
    const result = await diffViewer.run(context);
    expect(result.preview?.kind).toBe('diff');
  });

  it('uses a text preview for plain output', async () => {
    const { context } = makeContext({ oldText: 'a', newText: 'b', format: 'plain' });
    const result = await diffViewer.run(context);
    expect(result.preview?.kind).toBe('text');
  });

  it('reports progress and finishes at 1', async () => {
    const { context, progress } = makeContext({ oldText: 'a', newText: 'b' });
    await diffViewer.run(context);
    expect(progress.at(-1)).toBe(1);
  });

  it('stops when the run was already cancelled', async () => {
    const { context } = abortedContext({ oldText: 'a', newText: 'b' });
    await expect(diffViewer.run(context)).rejects.toMatchObject({ name: 'AbortError' });
  });
});
