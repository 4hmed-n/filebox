import { ToolError, type InputValue, type RunContext, type ToolFile } from '../types';

/**
 * Typed accessors for `RunContext.values`.
 *
 * Tool `run()` implementations receive whatever the generated form produced, so
 * they validate through these helpers instead of trusting the shape.
 */

function raw(ctx: RunContext, name: string): InputValue {
  return ctx.values[name];
}

/** Files for a `type: 'file'` input. Throws when the input is empty. */
export function getFiles(ctx: RunContext, name: string): ToolFile[] {
  const value = raw(ctx, name);
  if (!Array.isArray(value) || value.length === 0) {
    throw new ToolError('This tool needs at least one file. Drop one on the page or use the file picker.');
  }
  for (const file of value) {
    if (!file || !(file.bytes instanceof Uint8Array)) {
      throw new ToolError('One of the selected files could not be read.');
    }
  }
  return value as ToolFile[];
}

/** Files for a `type: 'file'` input, or `[]` when nothing was selected. */
export function getOptionalFiles(ctx: RunContext, name: string): ToolFile[] {
  const value = raw(ctx, name);
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) throw new ToolError('Unexpected file input.');
  return value as ToolFile[];
}

/** Trimmed text for a `type: 'textarea'` input, or `''`. */
export function getText(ctx: RunContext, name: string): string {
  const value = raw(ctx, name);
  if (typeof value !== 'string') return '';
  return value;
}

/**
 * Text content for a text tool: the first dropped file when present, otherwise
 * the pasted text. Throws when neither was provided.
 */
export function getTextOrFile(
  ctx: RunContext,
  fileName: string,
  textName: string,
  label: string,
): string {
  const first = getOptionalFiles(ctx, fileName)[0];
  if (first) {
    return new TextDecoder().decode(first.bytes);
  }
  const text = getText(ctx, textName);
  if (text.trim().length === 0) {
    throw new ToolError(`Provide ${label}: drop a file or paste the text.`);
  }
  return text;
}

/** Number for a `type: 'number'` input. Throws when missing or not finite. */
export function getNumber(ctx: RunContext, name: string, label: string): number {
  const value = raw(ctx, name);
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new ToolError(`"${label}" must be a number.`);
  }
  return value;
}

/** Number for a `type: 'number'` input with a fallback. */
export function getNumberOr(ctx: RunContext, name: string, fallback: number): number {
  const value = raw(ctx, name);
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** Boolean for a `type: 'checkbox'` input. */
export function getBoolean(ctx: RunContext, name: string): boolean {
  return raw(ctx, name) === true;
}

/** Boolean for a `type: 'checkbox'` input with a fallback for a missing value. */
export function getBooleanOr(ctx: RunContext, name: string, fallback: boolean): boolean {
  const value = raw(ctx, name);
  return typeof value === 'boolean' ? value : fallback;
}

/** String for a `type: 'select'` input. Throws when the value is not allowed. */
export function getChoice(
  ctx: RunContext,
  name: string,
  allowed: readonly string[],
  label: string,
): string {
  const value = raw(ctx, name);
  if (typeof value !== 'string' || !allowed.includes(value)) {
    throw new ToolError(`"${label}" must be one of: ${allowed.join(', ')}.`);
  }
  return value;
}

/**
 * String for a `type: 'select'` input, falling back to the plugin's declared
 * default when the caller did not supply a value.
 */
export function getChoiceOr(
  ctx: RunContext,
  name: string,
  allowed: readonly string[],
  fallback: string,
): string {
  const value = raw(ctx, name);
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value !== 'string' || !allowed.includes(value)) {
    throw new ToolError(`"${name}" must be one of: ${allowed.join(', ')}.`);
  }
  return value;
}

/** Reject the run when the user has already pressed Cancel. */
export function throwIfAborted(signal: AbortSignal): void {
  if (signal.aborted) throw new DOMException('Cancelled', 'AbortError');
}
