// fuzzy file search - find files by partial name or content
// uses simple levenshtein distance, not perfect but works

import { register } from '../registry';
import { type ToolPlugin, ToolError } from '../types';
import { getFiles, getText, throwIfAborted } from '../lib/values';

// calculate levenshtein distance between two strings
function levenshtein(a: string, b: string): number {
  const matrix: number[][] = [];

  for (let i = 0; i <= b.length; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= a.length; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }

  return matrix[b.length][a.length];
}

// check if query fuzzy matches target
function fuzzyMatch(query: string, target: string, threshold: number = 0.6): boolean {
  const queryLower = query.toLowerCase();
  const targetLower = target.toLowerCase();

  // exact substring match
  if (targetLower.includes(queryLower)) return true;

  // fuzzy match
  const distance = levenshtein(queryLower, targetLower);
  const similarity = 1 - distance / Math.max(queryLower.length, targetLower.length);

  return similarity >= threshold;
}

export const fuzzySearch: ToolPlugin = {
  id: 'fuzzy-search',
  title: 'Fuzzy Search',
  category: 'File Management',
  description: 'Search files by partial name or content with fuzzy matching. Finds close matches even with typos.',
  inputs: [
    {
      type: 'file',
      name: 'files',
      label: 'Files to search',
      accept: '*/*',
      multiple: true,
    },
    {
      type: 'textarea',
      name: 'query',
      label: 'Search query',
      rows: 1,
      placeholder: 'Type to search...',
    },
    {
      type: 'number',
      name: 'threshold',
      label: 'Match threshold (0-1)',
      min: 0,
      max: 1,
      step: 0.1,
      defaultValue: 0.6,
    },
  ],
  async run(ctx) {
    const files = getFiles(ctx, 'files');
    const query = getText(ctx, 'query');

    if (!query.trim()) {
      throw new ToolError('Please enter a search query');
    }

    const threshold = Number(ctx.values['threshold']) || 0.6;
    throwIfAborted(ctx.signal);

    const matches: Array<{ name: string; score: number; reason: string }> = [];

    for (const file of files) {
      const fileName = file.name;
      const score = 1 - levenshtein(query.toLowerCase(), fileName.toLowerCase()) / Math.max(query.length, fileName.length);

      if (score >= threshold) {
        matches.push({
          name: fileName,
          score,
          reason: 'filename match',
        });
      }

      // also search in text content for text files
      if (file.mimeType.startsWith('text/') || fileName.endsWith('.json') || fileName.endsWith('.md')) {
        try {
          const content = new TextDecoder().decode(file.bytes);
          if (content.toLowerCase().includes(query.toLowerCase())) {
            matches.push({
              name: fileName,
              score: 1.0,
              reason: 'content match',
            });
          }
        } catch {
          // ignore decode errors
        }
      }

      ctx.onProgress(files.indexOf(file) / files.length, `Searching ${fileName}`);
    }

    // sort by score
    matches.sort((a, b) => b.score - a.score);

    // format results
    let result = `Fuzzy Search Results for "${query}":\n`;
    result += '='.repeat(40) + '\n\n';

    if (matches.length === 0) {
      result += 'No matches found.\n';
    } else {
      matches.forEach((m, i) => {
        result += `${i + 1}. ${m.name} (score: ${(m.score * 100).toFixed(0)}%, ${m.reason})\n`;
      });
    }

    return {
      files: [{ name: 'search-results.txt', mimeType: 'text/plain', bytes: new TextEncoder().encode(result) }],
      summary: `Found ${matches.length} match${matches.length !== 1 ? 'es' : ''}`,
      preview: { kind: 'text' as const, content: result },
    };
  },
};

register(fuzzySearch);
