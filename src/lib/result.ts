import { encodeUtf8 } from './bytes';
import type { ToolResult } from '../types';

/** Longest preview rendered in the page; longer output is cut and flagged. */
export const PREVIEW_CHAR_LIMIT = 100_000;

export interface TextResultOptions {
  /** Full output text (this is what gets downloaded). */
  text: string;
  /** Name of the downloadable file. */
  outputName: string;
  mimeType: string;
  /** One-line outcome shown above the download links. */
  summary: string;
  previewKind?: 'text' | 'diff';
  /** Set to false to skip the in-page preview entirely. */
  preview?: boolean;
}

/** Build a `ToolResult` for a text-producing tool, with a size-capped preview. */
export function textResult(options: TextResultOptions): ToolResult {
  const { text, outputName, mimeType, summary, previewKind = 'text' } = options;
  const truncated = text.length > PREVIEW_CHAR_LIMIT;
  const result: ToolResult = {
    files: [{ name: outputName, mimeType, bytes: encodeUtf8(text) }],
    summary,
  };
  if (options.preview !== false) {
    result.preview = {
      kind: previewKind,
      content: truncated ? text.slice(0, PREVIEW_CHAR_LIMIT) : text,
      ...(truncated ? { truncated: true } : {}),
    };
  }
  return result;
}

/** `report.pdf` + `-merged` + `pdf` -> `report-merged.pdf`. */
export function withSuffix(name: string, suffix: string, extension: string): string {
  const dot = name.lastIndexOf('.');
  const stem = dot > 0 ? name.slice(0, dot) : name;
  return `${stem}${suffix}.${extension}`;
}
