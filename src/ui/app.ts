// ok so this is the main app file
// i know the structure is a bit messy but it works lol

import { getTool, listTools } from '../registry';
import { formatBytes } from '../lib/bytes';
import type {
  FileInputSpec,
  InputSpec,
  InputValue,
  ToolFile,
  ToolPlugin,
  ToolPreview,
  ToolResult,
} from '../types';
import { clear, h } from './dom';

// TODO: refactor this whole thing, it's getting spaghetti-ish
// but hey, if it ain't broke...

export interface ExecuteRequest {
  tool: ToolPlugin;
  values: Record<string, InputValue>;
  onProgress: (fraction: number, label?: string) => void;
  signal: AbortSignal;
}

export type Executor = (request: ExecuteRequest) => Promise<ToolResult>;

export interface AppOptions {
  execute: Executor;
}

function isFileSpec(spec: InputSpec): spec is FileInputSpec {
  return spec.type === 'file';
}

// this function is kinda hacky but works for most cases
export function acceptsFile(accept: string, file: { name: string; type: string }): boolean {
  const tokens = accept
    .split(',')
    .map((token) => token.trim().toLowerCase())
    .filter((token) => token.length > 0);

  if (tokens.length === 0) return true;

  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();

  return tokens.some((token) => {
    if (token.startsWith('.')) return name.endsWith(token);
    if (token.endsWith('/*')) return type.startsWith(token.slice(0, -1));
    return type === token;
  });
}

// ugh error handling is boring but necessary
function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { name?: unknown }).name === 'AbortError'
  );
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

// groups tools by category, keeps order stable
function groupTools(tools: readonly ToolPlugin[]): Array<[string, ToolPlugin[]]> {
  const groups = new Map<string, ToolPlugin[]>();

  for (const tool of tools) {
    const category = tool.category ?? 'Other';
    const bucket = groups.get(category);

    if (bucket) bucket.push(tool);
    else groups.set(category, [tool]);
  }

  return [...groups.entries()];
}

export function mountApp(root: HTMLElement, options: AppOptions): void {
  const tools = listTools();

  let current: ToolPlugin | undefined;
  let controller: AbortController | null = null;
  const fileState = new Map<string, File[]>();
  const dropzones = new Map<string, HTMLElement>();
  const fileInputs = new Map<string, HTMLInputElement>();
  const fileLists = new Map<string, HTMLElement>();
  let objectUrls: string[] = [];

  // build the nav
  const navButtons = new Map<string, HTMLButtonElement>();
  const nav = h('nav', { class: 'tool-nav', 'aria-label': 'Tools' });

  for (const [category, group] of groupTools(tools)) {
    const list = h('ul', { class: 'tool-list' });

    for (const tool of group) {
      const button = h(
        'button',
        {
          type: 'button',
          class: 'tool-button',
          'data-tool-id': tool.id,
          'data-magnetic': 'true',
          onClick: () => selectTool(tool.id),
        },
        h('span', { class: 'tool-button-title' }, tool.title),
      );

      navButtons.set(tool.id, button);
      list.append(h('li', null, button));
    }

    nav.append(h('h2', { class: 'tool-group' }, category), list);
  }

  // main UI elements
  const toolTitle = h('h2', { class: 'tool-title' });
  const toolDescription = h('p', { class: 'tool-description' });
  const fields = h('div', { class: 'fields' });

  const runButton = h('button', { type: 'submit', class: 'btn btn-premium', 'data-action': 'run', 'data-magnetic': 'true' }, 'Run tool');
  const cancelButton = h(
    'button',
    { type: 'button', class: 'btn', 'data-action': 'cancel', disabled: true, onClick: () => controller?.abort() },
    'Cancel',
  );
  const resetButton = h(
    'button',
    { type: 'button', class: 'btn btn-ghost', 'data-action': 'reset', onClick: () => resetTool() },
    'Reset',
  );

  const progressBar = h('progress', { class: 'progress-bar', max: '1', value: '0' });
  const progressLabel = h('span', { class: 'progress-label' });
  const progress = h('div', { class: 'progress', hidden: true }, progressBar, progressLabel);
  const status = h('p', { class: 'status', role: 'status', 'aria-live': 'polite' });
  const result = h('section', { class: 'result', hidden: true, 'aria-label': 'Result' });

  const form = h(
    'form',
    { class: 'tool-form', novalidate: true, onSubmit: (event: Event) => { event.preventDefault(); void run(); } },
    fields,
    h('div', { class: 'actions' }, runButton, cancelButton, resetButton),
    progress,
    status,
  );

  const main = h(
    'main',
    { class: 'tool-panel', 'data-reveal': 'right', 'data-reveal-delay': '100' },
    toolTitle,
    toolDescription,
    form,
    result,
  );

  // render everything
  root.replaceChildren(
    h(
      'header',
      { class: 'app-header', 'data-reveal': 'up' },
      h('h1', { class: 'text-gradient-animated' }, 'filebox'),
      h('p', { class: 'tagline' }, 'Eight file tools that run entirely in this browser tab. Nothing is uploaded.'),
    ),
    h('div', { class: 'app-body' }, nav, main),
    h(
      'footer',
      { class: 'app-footer', 'data-reveal': 'up' },
      h('p', null, 'Every tool runs locally: your files never leave this page.'),
    ),
  );

  // helper functions
  function revokeUrls(): void {
    for (const url of objectUrls) URL.revokeObjectURL(url);
    objectUrls = [];
  }

  function setStatus(message: string, kind: 'info' | 'error' = 'info'): void {
    status.textContent = message;
    status.dataset['kind'] = kind;
  }

  function setProgress(fraction: number | null, label?: string): void {
    if (fraction === null) {
      progress.hidden = true;
      progressBar.value = 0;
      progressLabel.textContent = '';
      return;
    }

    const clamped = Math.min(1, Math.max(0, Number.isFinite(fraction) ? fraction : 0));
    progress.hidden = false;
    progressBar.value = clamped;
    progressLabel.textContent = label ?? `${Math.round(clamped * 100)}%`;
  }

  function clearResult(): void {
    revokeUrls();
    clear(result);
    result.hidden = true;
  }

  // file list rendering with icons
  function getFileIcon(mimeType: string, name: string): string {
    if (mimeType.startsWith('image/')) return '🖼️';
    if (mimeType.startsWith('video/')) return '🎥';
    if (mimeType.startsWith('audio/')) return '🎵';
    if (mimeType.includes('pdf')) return '📄';
    if (mimeType.includes('json')) return '📋';
    if (mimeType.includes('csv') || mimeType.includes('text')) return '📊';
    if (name.endsWith('.zip') || name.endsWith('.tar') || name.endsWith('.gz')) return '🗜️';
    return '📁';
  }

  function renderFileList(spec: FileInputSpec): void {
    const list = fileLists.get(spec.name);
    if (!list) return;

    const files = fileState.get(spec.name) ?? [];
    clear(list);

    for (const file of files) {
      const icon = getFileIcon(file.type, file.name);

      list.append(
        h(
          'li',
          { class: 'file-item' },
          h('span', { class: 'file-icon' }, icon),
          h('span', { class: 'file-name' }, file.name),
          h('span', { class: 'file-size' }, formatBytes(file.size)),
        ),
      );
    }

    list.hidden = files.length === 0;
  }

  function assignFiles(spec: FileInputSpec, incoming: readonly File[]): void {
    if (incoming.length === 0) return;

    const existing = fileState.get(spec.name) ?? [];
    const next = spec.multiple ? [...existing, ...incoming] : incoming.slice(0, 1);

    fileState.set(spec.name, next);
    renderFileList(spec);

    const zone = dropzones.get(spec.name);
    zone?.classList.remove('drag-active');

    setStatus(`${next.length} file${next.length === 1 ? '' : 's'} ready.`);
  }

  function buildFileControl(spec: FileInputSpec, id: string): HTMLElement {
    const input = h('input', {
      type: 'file',
      id,
      class: 'file-input',
      accept: spec.accept,
      multiple: Boolean(spec.multiple),
      hidden: true,
      onChange: (event: Event) => {
        const target = event.target as HTMLInputElement;
        assignFiles(spec, [...(target.files ?? [])]);
        target.value = '';
      },
    });

    const list = h('ul', { class: 'file-list', hidden: true });

    const zone = h(
      'div',
      {
        class: 'dropzone',
        'data-input': spec.name,
        tabindex: '0',
        role: 'button',
        'aria-label': `${spec.label}: drop files here or press Enter to browse`,
        onClick: () => input.click(),
        onKeydown: (event: KeyboardEvent) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            input.click();
          }
        },
        onDragenter: (event: DragEvent) => {
          event.preventDefault();
          zone.classList.add('drag-active');
        },
        onDragover: (event: DragEvent) => {
          event.preventDefault();
          if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
          zone.classList.add('drag-active');
        },
        onDragleave: () => zone.classList.remove('drag-active'),
        onDrop: (event: DragEvent) => {
          event.preventDefault();
          event.stopPropagation();
          zone.classList.remove('drag-active');
          assignFiles(spec, [...(event.dataTransfer?.files ?? [])]);
        },
      },
      h('p', { class: 'dropzone-text' }, 'Drop files here, or click to choose'),
      h('p', { class: 'dropzone-accept' }, `Accepts ${spec.accept.split(',').join(', ')}`),
      input,
      list,
    );

    fileInputs.set(spec.name, input);
    fileLists.set(spec.name, list);
    dropzones.set(spec.name, zone);

    return zone;
  }

  function buildControl(spec: InputSpec, id: string): HTMLElement {
    switch (spec.type) {
      case 'file':
        return buildFileControl(spec, id);
      case 'textarea':
        return h('textarea', {
          id,
          class: 'control',
          rows: spec.rows ?? 6,
          placeholder: spec.placeholder ?? '',
          spellcheck: 'false',
        });
      case 'number':
        return h('input', {
          id,
          class: 'control',
          type: 'number',
          min: spec.min,
          max: spec.max,
          step: spec.step ?? 1,
          value: spec.defaultValue ?? '',
        });
      case 'select':
        return h(
          'select',
          { id, class: 'control' },
          ...spec.options.map((option) =>
            h('option', { value: option.value, selected: option.value === spec.defaultValue }, option.label),
          ),
        );
      case 'checkbox':
        return h('input', { id, class: 'control control-checkbox', type: 'checkbox', checked: Boolean(spec.defaultValue) });
    }
  }

  function renderField(spec: InputSpec): HTMLElement {
    const id = `field-${spec.name}`;
    const control = buildControl(spec, id);
    const help = spec.help ? h('p', { class: 'field-help' }, spec.help) : null;

    return h(
      'div',
      { class: `field field-${spec.type}`, 'data-field': spec.name },
      h('label', { class: 'field-label', for: id }, spec.label),
      control,
      help,
    );
  }

  async function collectValues(): Promise<Record<string, InputValue>> {
    const values: Record<string, InputValue> = {};

    if (!current) return values;

    for (const spec of current.inputs) {
      const control = fields.querySelector<HTMLElement>(`#field-${CSS.escape(spec.name)}`);

      switch (spec.type) {
        case 'file': {
          const files = fileState.get(spec.name) ?? [];
          const read: ToolFile[] = [];

          for (const file of files) {
            read.push({
              name: file.name,
              mimeType: file.type || 'application/octet-stream',
              bytes: new Uint8Array(await file.arrayBuffer()),
            });
          }

          values[spec.name] = read;
          break;
        }
        case 'textarea':
          values[spec.name] = (control as HTMLTextAreaElement).value;
          break;
        case 'number': {
          const raw = (control as HTMLInputElement).value;
          values[spec.name] = raw === '' ? undefined : Number(raw);
          break;
        }
        case 'select':
          values[spec.name] = (control as HTMLSelectElement).value;
          break;
        case 'checkbox':
          values[spec.name] = (control as HTMLInputElement).checked;
          break;
      }
    }

    return values;
  }

  function renderPreview(preview: ToolPreview): HTMLElement {
    const pre = h('pre', { class: `preview preview-${preview.kind}`, tabindex: '0' });

    if (preview.kind === 'diff') {
      for (const line of preview.content.split('\n')) {
        const className = line.startsWith('+++') || line.startsWith('---')
          ? 'diff-line diff-file'
          : line.startsWith('@@')
            ? 'diff-line diff-hunk'
            : line.startsWith('+')
              ? 'diff-line diff-add'
              : line.startsWith('-')
                ? 'diff-line diff-del'
                : 'diff-line diff-context';

        pre.append(h('span', { class: className }, `${line}\n`));
      }
    } else {
      pre.textContent = preview.content;
    }

    const wrapper = h('div', { class: 'preview-wrapper' }, pre);

    if (preview.truncated) {
      wrapper.append(h('p', { class: 'preview-note' }, 'Preview truncated. The download contains the full output.'));
    }

    return wrapper;
  }

  function renderResult(payload: ToolResult): void {
    revokeUrls();

    const nodes: Node[] = [h('p', { class: 'result-summary' }, payload.summary)];

    if (payload.files.length > 0) {
      const list = h('ul', { class: 'download-list' });

      for (const file of payload.files) {
        const url = URL.createObjectURL(new Blob([file.bytes as BlobPart], { type: file.mimeType }));
        objectUrls.push(url);

        list.append(
          h(
            'li',
            null,
            h('a', { class: 'download', href: url, download: file.name, 'data-download': file.name }, file.name),
            h('span', { class: 'file-size' }, formatBytes(file.bytes.length)),
          ),
        );
      }

      nodes.push(h('h3', { class: 'result-heading' }, 'Download'), list);
    }

    if (payload.preview) {
      nodes.push(h('h3', { class: 'result-heading' }, 'Preview'), renderPreview(payload.preview));
    }

    result.replaceChildren(...nodes);
    result.hidden = false;
  }

  async function run(): Promise<void> {
    const tool = current;
    if (!tool || controller) return;

    clearResult();
    setStatus('Reading input…');

    let values: Record<string, InputValue>;
    try {
      values = await collectValues();
    } catch (error) {
      setStatus(`Could not read the input: ${errorMessage(error)}`, 'error');
      return;
    }

    controller = new AbortController();
    runButton.disabled = true;
    cancelButton.disabled = false;
    setProgress(0, 'Starting…');
    setStatus('');

    try {
      const payload = await options.execute({
        tool,
        values,
        onProgress: (fraction, label) => setProgress(fraction, label),
        signal: controller.signal,
      });

      renderResult(payload);
      setProgress(1, 'Done');
      setStatus(payload.summary);
    } catch (error) {
      if (isAbortError(error)) {
        setProgress(null);
        setStatus('Cancelled. Nothing was produced.');
      } else {
        setProgress(null);
        setStatus(errorMessage(error), 'error');
      }
    } finally {
      controller = null;
      runButton.disabled = false;
      cancelButton.disabled = true;
    }
  }

  function resetTool(): void {
    controller?.abort();
    fileState.clear();

    for (const input of fileInputs.values()) input.value = '';

    if (current) {
      for (const spec of current.inputs) {
        if (isFileSpec(spec)) renderFileList(spec);
      }
    }

    clearResult();
    setProgress(null);
    setStatus('');
  }

  function renderTool(tool: ToolPlugin): void {
    current = tool;
    controller?.abort();
    controller = null;
    fileState.clear();
    dropzones.clear();
    fileInputs.clear();
    fileLists.clear();
    clearResult();
    setProgress(null);
    setStatus('');

    toolTitle.textContent = tool.title;
    toolDescription.textContent = tool.description;
    fields.replaceChildren(...tool.inputs.map(renderField));

    runButton.disabled = false;
    cancelButton.disabled = true;

    for (const [id, button] of navButtons) {
      button.classList.toggle('active', id === tool.id);
      button.setAttribute('aria-current', id === tool.id ? 'true' : 'false');
    }

    document.title = `${tool.title} — filebox`;
  }

  function selectTool(id: string): void {
    const tool = getTool(id) ?? tools[0];
    if (!tool) return;

    if (location.hash !== `#${tool.id}`) {
      location.hash = tool.id;
      return; // the hashchange listener renders it
    }

    renderTool(tool);
  }

  function syncFromHash(): void {
    const requested = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
    renderTool(getTool(requested) ?? tools[0]!);
  }

  // global drag-drop handler
  window.addEventListener('dragover', (event) => event.preventDefault());
  window.addEventListener('drop', (event) => {
    event.preventDefault();

    const files = [...(event.dataTransfer?.files ?? [])];
    if (files.length === 0 || !current) return;

    const fileSpecs = current.inputs.filter(isFileSpec);

    if (fileSpecs.length === 0) {
      setStatus('This tool works on text, not files. Paste the text instead.', 'error');
      return;
    }

    const spec = fileSpecs.find((candidate) => files.some((file) => acceptsFile(candidate.accept, file))) ?? fileSpecs[0]!;
    assignFiles(spec, files);
  });

  window.addEventListener('hashchange', syncFromHash);

  if (tools.length === 0) {
    root.replaceChildren(h('p', { class: 'empty' }, 'No tools are registered.'));
    return;
  }

  syncFromHash();
}
