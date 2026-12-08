import { describe, expect, it } from 'vitest';
import { CsvParseError, detectDelimiter, parseCsv, parseNumberish } from '../../src/lib/csv';

describe('parseCsv', () => {
  it('parses plain rows', () => {
    expect(parseCsv('a,b,c\n1,2,3')).toEqual([
      ['a', 'b', 'c'],
      ['1', '2', '3'],
    ]);
  });

  it('keeps delimiters inside quoted fields', () => {
    expect(parseCsv('name,note\nAda,"one, two"')).toEqual([
      ['name', 'note'],
      ['Ada', 'one, two'],
    ]);
  });

  it('keeps newlines inside quoted fields', () => {
    expect(parseCsv('id,text\n1,"line one\nline two"')).toEqual([
      ['id', 'text'],
      ['1', 'line one\nline two'],
    ]);
  });

  it('unescapes doubled quotes', () => {
    expect(parseCsv('a\n"He said ""hi"""')).toEqual([['a'], ['He said "hi"']]);
  });

  it('handles CRLF, LF and bare CR row separators', () => {
    expect(parseCsv('a,b\r\n1,2\r\n3,4')).toEqual([
      ['a', 'b'],
      ['1', '2'],
      ['3', '4'],
    ]);
    expect(parseCsv('a,b\r1,2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('ignores a trailing newline but keeps interior blank lines out', () => {
    expect(parseCsv('a\n1\n')).toEqual([['a'], ['1']]);
    expect(parseCsv('a\n\n1')).toEqual([['a'], ['1']]);
  });

  it('keeps a row that holds a single quoted empty field', () => {
    expect(parseCsv('a\n""')).toEqual([['a'], ['']]);
  });

  it('keeps empty fields', () => {
    expect(parseCsv('a,,c')).toEqual([['a', '', 'c']]);
    expect(parseCsv(',')).toEqual([['', '']]);
  });

  it('treats a quote in the middle of a field as a literal character', () => {
    expect(parseCsv('5" nails,x')).toEqual([['5" nails', 'x']]);
  });

  it('strips a UTF-8 BOM', () => {
    expect(parseCsv('\uFEFFa,b')).toEqual([['a', 'b']]);
  });

  it('supports other delimiters', () => {
    expect(parseCsv('a;b\n1;2', ';')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
    expect(parseCsv('a\tb\n1\t2', '\t')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('rejects an unterminated quote', () => {
    expect(() => parseCsv('a\n"never closed')).toThrow(CsvParseError);
    expect(() => parseCsv('a\nb\n"never closed')).toThrow(/line 3/);
  });

  it('rejects a multi-character delimiter', () => {
    expect(() => parseCsv('a,b', ',,')).toThrow(/single character/);
  });

  it('returns no rows for empty input', () => {
    expect(parseCsv('')).toEqual([]);
    expect(parseCsv('\n\n')).toEqual([]);
  });

  it('parses a quoted field at the very end without a newline', () => {
    expect(parseCsv('a,"b"')).toEqual([['a', 'b']]);
  });
});

describe('detectDelimiter', () => {
  it('detects a comma', () => {
    expect(detectDelimiter('a,b,c\n1,2,3')).toBe(',');
  });

  it('detects a semicolon', () => {
    expect(detectDelimiter('a;b;c\n1;2;3')).toBe(';');
  });

  it('detects a tab', () => {
    expect(detectDelimiter('a\tb\tc')).toBe('\t');
  });

  it('detects a pipe', () => {
    expect(detectDelimiter('a|b|c')).toBe('|');
  });

  it('ignores delimiters inside quotes', () => {
    expect(detectDelimiter('"a;b;c;d",x')).toBe(',');
  });

  it('falls back to a comma', () => {
    expect(detectDelimiter('single column')).toBe(',');
  });

  it('skips leading blank lines and a BOM', () => {
    expect(detectDelimiter('\uFEFF\n\na;b')).toBe(';');
  });
});

describe('parseNumberish', () => {
  it('converts plain integers and decimals', () => {
    expect(parseNumberish('42')).toBe(42);
    expect(parseNumberish('-3.5')).toBe(-3.5);
    expect(parseNumberish('1e3')).toBe(1000);
    expect(parseNumberish('0')).toBe(0);
  });

  it('keeps values that only look numeric', () => {
    expect(parseNumberish('007')).toBe('007');
    expect(parseNumberish('1,000')).toBe('1,000');
    expect(parseNumberish('12abc')).toBe('12abc');
    expect(parseNumberish('')).toBe('');
    expect(parseNumberish('NaN')).toBe('NaN');
  });

  it('keeps oversized and non-finite values as strings', () => {
    expect(parseNumberish('12345678901234567890')).toBe('12345678901234567890');
    expect(parseNumberish('1e999')).toBe('1e999');
  });
});
