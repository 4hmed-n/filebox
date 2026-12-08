import { describe, expect, it } from 'vitest';
import {
  bytesEqual,
  concatBytes,
  decodeUtf8,
  encodeUtf8,
  extensionOf,
  formatBytes,
  stripExtension,
} from '../../src/lib/bytes';

describe('bytes helpers', () => {
  it('round-trips UTF-8 including astral characters', () => {
    const text = 'hello — wörld — 日本語';
    expect(decodeUtf8(encodeUtf8(text))).toBe(text);
  });

  it('encodes multi-byte characters as UTF-8', () => {
    expect(Array.from(encodeUtf8('é'))).toEqual([0xc3, 0xa9]);
  });

  it('strips only the last extension', () => {
    expect(stripExtension('report.final.pdf')).toBe('report.final');
    expect(stripExtension('noextension')).toBe('noextension');
    expect(stripExtension('.hidden')).toBe('.hidden');
  });

  it('reads the lower-cased extension', () => {
    expect(extensionOf('Photo.JPEG')).toBe('jpeg');
    expect(extensionOf('archive.tar.gz')).toBe('gz');
    expect(extensionOf('plain')).toBe('');
  });

  it('compares byte arrays', () => {
    expect(bytesEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 3]))).toBe(true);
    expect(bytesEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2]))).toBe(false);
    expect(bytesEqual(new Uint8Array([1, 2, 3]), new Uint8Array([1, 2, 4]))).toBe(false);
  });

  it('formats byte sizes', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1024)).toBe('1.0 KB');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(10 * 1024 * 1024)).toBe('10 MB');
  });

  it('concatenates chunks', () => {
    const merged = concatBytes([new Uint8Array([1]), new Uint8Array([]), new Uint8Array([2, 3])]);
    expect(Array.from(merged)).toEqual([1, 2, 3]);
  });
});
