import { describe, expect, it } from 'vitest';
import { diffText, formatUnified } from '../../src/lib/diff';

describe('diffText', () => {
  it('returns no changes for identical text', () => {
    const result = diffText('hello\nworld', 'hello\nworld');
    expect(result.additions).toBe(0);
    expect(result.deletions).toBe(0);
    expect(result.lines.every((l) => l.kind === 'context')).toBe(true);
  });

  it('detects a single addition', () => {
    const result = diffText('a\nb', 'a\nb\nc');
    expect(result.additions).toBe(1);
    expect(result.deletions).toBe(0);
    expect(result.lines.filter((l) => l.kind === 'add')).toHaveLength(1);
  });

  it('detects a single deletion', () => {
    const result = diffText('a\nb\nc', 'a\nb');
    expect(result.additions).toBe(0);
    expect(result.deletions).toBe(1);
    expect(result.lines.filter((l) => l.kind === 'del')).toHaveLength(1);
  });

  it('detects a modification (delete + add)', () => {
    const result = diffText('a\nb\nc', 'a\nx\nc');
    expect(result.additions).toBe(1);
    expect(result.deletions).toBe(1);
  });

  it('handles empty old text', () => {
    const result = diffText('', 'a\nb');
    expect(result.additions).toBe(2);
    expect(result.deletions).toBe(0);
  });

  it('handles empty new text', () => {
    const result = diffText('a\nb', '');
    expect(result.additions).toBe(0);
    expect(result.deletions).toBe(2);
  });

  it('handles both empty', () => {
    const result = diffText('', '');
    expect(result.additions).toBe(0);
    expect(result.deletions).toBe(0);
    expect(result.lines).toHaveLength(0);
  });

  it('assigns line numbers correctly', () => {
    const result = diffText('a\nb\nc', 'a\nx\nc');
    const del = result.lines.find((l) => l.kind === 'del');
    const add = result.lines.find((l) => l.kind === 'add');
    expect(del?.oldLine).toBe(2);
    expect(add?.newLine).toBe(2);
  });
});

describe('formatUnified', () => {
  it('formats a simple diff with header and hunk', () => {
    const diff = diffText('a\nb\nc', 'a\nx\nc');
    const output = formatUnified(diff, 'old.txt', 'new.txt');
    expect(output).toContain('--- old.txt');
    expect(output).toContain('+++ new.txt');
    expect(output).toContain('@@ -1,3 +1,3 @@');
    expect(output).toContain(' a');
    expect(output).toContain('-b');
    expect(output).toContain('+x');
    expect(output).toContain(' c');
  });

  it('formats an empty diff', () => {
    const diff = diffText('', '');
    const output = formatUnified(diff);
    expect(output).toContain('@@ -0,0 +0,0 @@');
  });

  it('ends with a newline', () => {
    const diff = diffText('a', 'b');
    const output = formatUnified(diff);
    expect(output.endsWith('\n')).toBe(true);
  });
});
