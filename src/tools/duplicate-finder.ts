/**
 * Duplicate file finder - finds files with identical content using hashing.
 *
 * Uses a simple hash (not cryptographic) to compare files. Good enough for
 * finding duplicates in a batch of files the user selected.
 *
 * Performance note: This loads all files into memory. For very large files
 * or many files, this could be slow. Consider streaming hashes in the future.
 */

import { register } from '../registry';
import { ToolError, type ToolPlugin } from '../types';
import { getFiles, throwIfAborted } from '../lib/values';

// Simple hash function - not secure but fast for duplicate detection
function simpleHash(bytes: Uint8Array): string {
  let hash = 0;
  for (let i = 0; i < bytes.length; i++) {
    hash = ((hash << 5) - hash) + (bytes[i] || 0);
    hash = hash & hash; // Convert to 32bit integer
  }
  return hash.toString(36);
}

export const duplicateFinder: ToolPlugin = {
  id: 'duplicate-finder',
  title: 'Find Duplicates',
  category: 'File Management',
  description: 'Find duplicate files by comparing content. Select multiple files and see which ones are identical.',
  inputs: [
    {
      type: 'file',
      name: 'files',
      label: 'Files to check',
      accept: '*/*',
      multiple: true,
      help: 'Select 3 or more files to check for duplicates',
    },
  ],
  async run(ctx) {
    const files = getFiles(ctx, 'files');
    if (!files || files.length < 3) {
      throw new ToolError('Need at least 3 files to find duplicates.');
    }

    throwIfAborted(ctx.signal);

    // Group files by hash
    const hashGroups = new Map<string, Array<{ name: string; size: number }>>();

    for (let i = 0; i < files.length; i++) {
      const file = files[i]!;
      const hash = simpleHash(file.bytes);

      if (!hashGroups.has(hash)) {
        hashGroups.set(hash, []);
      }
      hashGroups.get(hash)!.push({ name: file.name, size: file.bytes!.length });

      ctx.onProgress((i + 1) / files.length, `Hashed ${i + 1}/${files.length}`);
    }

    throwIfAborted(ctx.signal);

    // Find groups with more than one file
    const duplicates: Array<{ hash: string; files: Array<{ name: string; size: number }> }> = [];
    for (const [hash, group] of hashGroups) {
      if (group.length > 1) {
        duplicates.push({ hash, files: group });
      }
    }

    // Format results
    let result = '';
    if (duplicates.length === 0) {
      result = 'No duplicates found! All files are unique.';
    } else {
      result = `Found ${duplicates.length} group(s) of duplicates:\n\n`;
      duplicates.forEach((group, idx) => {
        result += `Group ${idx + 1} (${group.files.length} files):\n`;
        group.files.forEach(f => {
          result += `  - ${f.name} (${Math.round(f.size / 1024)}KB)\n`;
        });
        result += '\n';
      });
    }

    return {
      files: [{ name: 'duplicates-report.txt', mimeType: 'text/plain', bytes: new TextEncoder().encode(result) }],
      summary: duplicates.length === 0
        ? 'No duplicates found.'
        : `Found ${duplicates.length} group(s) with ${duplicates.reduce((sum, g) => sum + g.files.length, 0)} total files.`,
      preview: {
        kind: 'text' as const,
        content: result,
      },
    };
  },
};

register(duplicateFinder);
