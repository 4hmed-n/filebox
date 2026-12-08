/**
 * The plugin contract.
 *
 * Every tool in filebox is a plain object that satisfies `ToolPlugin`. The UI
 * is generated from these declarations: nothing in `src/ui` knows the name of a
 * concrete tool.
 */

export interface ToolFile {
  name: string;
  mimeType: string;
  bytes: Uint8Array;
}

interface BaseInputSpec {
  /** Key used in `RunContext.values`. */
  name: string;
  label: string;
  /** Short hint rendered under the control. */
  help?: string;
}

export interface FileInputSpec extends BaseInputSpec {
  type: 'file';
  /** `accept` attribute for the file picker, e.g. `application/pdf,.pdf`. */
  accept: string;
  multiple?: boolean;
  required?: boolean;
}

export interface TextInputSpec extends BaseInputSpec {
  type: 'textarea';
  placeholder?: string;
  rows?: number;
  required?: boolean;
}

export interface NumberInputSpec extends BaseInputSpec {
  type: 'number';
  min?: number;
  max?: number;
  step?: number;
  defaultValue?: number;
  required?: boolean;
}

export interface SelectInputSpec extends BaseInputSpec {
  type: 'select';
  options: ReadonlyArray<{ value: string; label: string }>;
  defaultValue?: string;
}

export interface CheckboxInputSpec extends BaseInputSpec {
  type: 'checkbox';
  defaultValue?: boolean;
}

export type InputSpec =
  | FileInputSpec
  | TextInputSpec
  | NumberInputSpec
  | SelectInputSpec
  | CheckboxInputSpec;

export type InputValue = ToolFile[] | string | number | boolean | undefined;

export interface RunContext {
  /** Raw values collected from the generated form. */
  values: Record<string, InputValue>;
  /** Report progress as a fraction in [0, 1]. */
  onProgress: (fraction: number, label?: string) => void;
  /** Aborted when the user presses Cancel. */
  signal: AbortSignal;
}

export interface ToolOutputFile {
  name: string;
  mimeType: string;
  bytes: Uint8Array;
}

export interface ToolPreview {
  kind: 'text' | 'diff';
  content: string;
  /** True when `content` was cut short to keep the DOM small. */
  truncated?: boolean;
}

export interface ToolResult {
  files: ToolOutputFile[];
  /** One-line human readable outcome, e.g. `Merged 3 files into 12 pages`. */
  summary: string;
  preview?: ToolPreview;
}

export interface ToolPlugin {
  id: string;
  title: string;
  description: string;
  /** Group heading used by the generated tool list, e.g. `PDF`. */
  category?: string;
  inputs: InputSpec[];
  run(context: RunContext): Promise<ToolResult>;
}

/** Error type for problems that are the user's to fix (bad input, bad options). */
export class ToolError extends Error {
  override readonly name = 'ToolError';
}
