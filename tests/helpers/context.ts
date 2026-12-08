import type { InputValue, RunContext, ToolFile } from '../../src/types';

export interface ContextOptions {
  signal?: AbortSignal;
  onProgress?: (fraction: number, label?: string) => void;
}

export interface RecordedContext {
  context: RunContext;
  /** Every progress fraction reported by the tool, in order. */
  progress: number[];
  /** Labels reported alongside progress, in order. */
  labels: string[];
}

/** Build a `RunContext` for a unit test and record the progress it reports. */
export function makeContext(
  values: Record<string, InputValue> = {},
  options: ContextOptions = {},
): RecordedContext {
  const progress: number[] = [];
  const labels: string[] = [];
  const context: RunContext = {
    values,
    signal: options.signal ?? new AbortController().signal,
    onProgress: (fraction, label) => {
      progress.push(fraction);
      if (label !== undefined) labels.push(label);
      options.onProgress?.(fraction, label);
    },
  };
  return { context, progress, labels };
}

/** Build a `ToolFile` from a string or raw bytes. */
export function toolFile(name: string, content: string | Uint8Array, mimeType = 'application/octet-stream'): ToolFile {
  const bytes = typeof content === 'string' ? new TextEncoder().encode(content) : content;
  return { name, mimeType, bytes };
}

/** Decode an output file as UTF-8 text. */
export function outputText(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

/** A `RunContext` whose signal is already aborted. */
export function abortedContext(values: Record<string, InputValue> = {}): RecordedContext {
  const controller = new AbortController();
  controller.abort();
  return makeContext(values, { signal: controller.signal });
}
