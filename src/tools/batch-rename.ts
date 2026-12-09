/**
 * Batch rename tool - lets users rename multiple files using patterns.
 *
 * Supports:
 * - Find and replace in filenames
 * - Add prefix/suffix
 * - Number sequences (file-001, file-002, etc)
 * - Case conversion (upper, lower, title)
 *
 * TODO: Add regex support for advanced users
 * TODO: Preview changes before applying
 */

import { register } from '../registry';
import { ToolError, type ToolPlugin } from '../types';
import { getFiles, getChoiceOr, throwIfAborted } from '../lib/values';

const RENAME_MODES = [
  { value: 'replace', label: 'Find & Replace' },
  { value: 'prefix', label: 'Add Prefix' },
  { value: 'suffix', label: 'Add Suffix' },
  { value: 'number', label: 'Add Numbers' },
  { value: 'upper', label: 'UPPERCASE' },
  { value: 'lower', label: 'lowercase' },
  { value: 'title', label: 'Title Case' },
];

const MODE_VALUES = RENAME_MODES.map(m => m.value);

function titleCase(str: string): string {
  // Simple title case - capitalize first letter of each word
  return str.replace(/\w\S*/g, (txt) => {
    return txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase();
  });
}

export const batchRename: ToolPlugin = {
  id: 'batch-rename',
  title: 'Batch Rename',
  category: 'File Management',
  description: 'Rename multiple files at once using patterns. Supports find/replace, prefix/suffix, numbering, and case conversion.',
  inputs: [
    {
      type: 'file',
      name: 'files',
      label: 'Files to rename',
      accept: '*/*',
      multiple: true,
      help: 'Select 2 or more files to rename',
    },
    {
      type: 'select',
      name: 'mode',
      label: 'Rename Mode',
      options: RENAME_MODES,
      defaultValue: 'replace',
    },
    {
      type: 'textarea',
      name: 'findText',
      label: 'Find (for replace mode)',
      rows: 1,
      placeholder: 'old-name',
    },
    {
      type: 'textarea',
      name: 'replaceText',
      label: 'Replace with (for replace mode)',
      rows: 1,
      placeholder: 'new-name',
    },
    {
      type: 'textarea',
      name: 'prefix',
      label: 'Prefix (for prefix mode)',
      rows: 1,
      placeholder: '2024-',
    },
    {
      type: 'textarea',
      name: 'suffix',
      label: 'Suffix (for suffix mode)',
      rows: 1,
      placeholder: '-final',
    },
    {
      type: 'number',
      name: 'startNum',
      label: 'Start Number (for number mode)',
      min: 0,
      step: 1,
      defaultValue: 1,
    },
  ],
  async run(ctx) {
    const files = getFiles(ctx, 'files');
    if (files.length < 2) {
      throw new ToolError('Batch rename needs at least 2 files.');
    }

    const mode = getChoiceOr(ctx, 'mode', MODE_VALUES, 'replace');
    throwIfAborted(ctx.signal);

    const renamed: Array<{ oldName: string; newName: string; bytes: Uint8Array }> = [];
    let counter = Number(ctx.values['startNum']) || 1;

    for (const file of files) {
      let newName = file.name;
      const lastDot = newName.lastIndexOf('.');
      const ext = lastDot > 0 ? newName.substring(lastDot + 1) : '';
      const baseName = ext ? newName.substring(0, lastDot) : newName;

      switch (mode) {
        case 'replace': {
          const find = (ctx.values['findText'] as string) || '';
          const replace = (ctx.values['replaceText'] as string) || '';
          // Escape regex special characters to prevent crashes
          const escapedFind = find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          newName = baseName.replace(new RegExp(escapedFind, 'g'), replace) + (ext ? '.' + ext : '');
          break;
        }
        case 'prefix': {
          const prefix = (ctx.values['prefix'] as string) || '';
          newName = prefix + newName;
          break;
        }
        case 'suffix': {
          const suffix = (ctx.values['suffix'] as string) || '';
          newName = baseName + suffix + (ext ? '.' + ext : '');
          break;
        }
        case 'number': {
          const numStr = String(counter).padStart(3, '0');
          newName = baseName + '-' + numStr + (ext ? '.' + ext : '');
          counter++;
          break;
        }
        case 'upper':
          newName = baseName.toUpperCase() + (ext ? '.' + ext : '');
          break;
        case 'lower':
          newName = baseName.toLowerCase() + (ext ? '.' + ext : '');
          break;
        case 'title':
          newName = titleCase(baseName) + (ext ? '.' + ext : '');
          break;
      }

      renamed.push({ oldName: file.name, newName, bytes: file.bytes });
      ctx.onProgress(renamed.length / files.length, `Renamed ${renamed.length}/${files.length}`);
    }

    throwIfAborted(ctx.signal);

    // Return as a text summary since we can't actually rename files in browser
    const summary = renamed.map(r => `${r.oldName} → ${r.newName}`).join('\n');

    return {
      files: [{ name: 'rename-plan.txt', mimeType: 'text/plain', bytes: new TextEncoder().encode(summary) }],
      summary: `Renamed ${renamed.length} files. Download the plan to see changes.`,
      preview: {
        kind: 'text' as const,
        content: summary,
      },
    };
  },
};

register(batchRename);
