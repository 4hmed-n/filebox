// smart file organizer - uses simple heuristics to categorize files
// not real ML but works surprisingly well for basic stuff

import { register } from '../registry';
import { type ToolPlugin } from '../types';
import { getFiles, throwIfAborted } from '../lib/values';

interface FileCategory {
  name: string;
  extensions: string[];
  mimeTypes: string[];
  icon: string;
}

// kinda arbitrary categories but they work ok
const CATEGORIES: FileCategory[] = [
  { name: 'Images', extensions: ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg'], mimeTypes: ['image/'], icon: '🖼️' },
  { name: 'Videos', extensions: ['.mp4', '.avi', '.mov', '.webm', '.mkv'], mimeTypes: ['video/'], icon: '🎥' },
  { name: 'Audio', extensions: ['.mp3', '.wav', '.ogg', '.flac', '.aac'], mimeTypes: ['audio/'], icon: '🎵' },
  { name: 'Documents', extensions: ['.pdf', '.doc', '.docx', '.txt', '.md'], mimeTypes: ['application/pdf', 'text/'], icon: '📄' },
  { name: 'Archives', extensions: ['.zip', '.rar', '.7z', '.tar', '.gz'], mimeTypes: ['application/zip', 'application/gzip'], icon: '🗜️' },
  { name: 'Code', extensions: ['.js', '.ts', '.py', '.java', '.cpp', '.html', '.css'], mimeTypes: ['text/'], icon: '💻' },
  { name: 'Data', extensions: ['.json', '.csv', '.xml', '.yaml', '.yml'], mimeTypes: ['application/json', 'text/csv'], icon: '📊' },
];

function categorizeFile(name: string, mimeType: string): FileCategory {
  const ext = '.' + name.split('.').pop()?.toLowerCase();

  for (const cat of CATEGORIES) {
    if (cat.extensions.includes(ext)) return cat;
    if (cat.mimeTypes.some(m => mimeType.startsWith(m))) return cat;
  }

  return { name: 'Other', extensions: [], mimeTypes: [], icon: '📁' };
}

export const smartOrganizer: ToolPlugin = {
  id: 'smart-organizer',
  title: 'Smart Organizer',
  category: 'File Management',
  description: 'Automatically categorize files using smart heuristics. Groups by type with suggestions.',
  inputs: [
    {
      type: 'file',
      name: 'files',
      label: 'Files to organize',
      accept: '*/*',
      multiple: true,
    },
  ],
  async run(ctx) {
    const files = getFiles(ctx, 'files');
    throwIfAborted(ctx.signal);

    // group files by category
    const grouped = new Map<string, Array<{ name: string; size: number }>>();

    for (const file of files) {
      const cat = categorizeFile(file.name, file.mimeType || '');
      if (!grouped.has(cat.name)) {
        grouped.set(cat.name, []);
      }
      grouped.get(cat.name)!.push({ name: file.name, size: file.bytes.length });

      ctx.onProgress(files.indexOf(file) / files.length, `Categorizing ${file.name}`);
    }

    throwIfAborted(ctx.signal);

    // build report
    let report = '📁 Smart File Organization Report\n';
    report += '='.repeat(40) + '\n\n';

    let totalSize = 0;
    for (const [catName, catFiles] of grouped) {
      const cat = CATEGORIES.find(c => c.name === catName) || { name: 'Other', extensions: [], mimeTypes: [], icon: '📁' };
      const catSize = catFiles.reduce((sum, f) => sum + f.size, 0);
      totalSize += catSize;

      report += `${cat.icon} ${catName} (${catFiles.length} files, ${(catSize / 1024).toFixed(1)}KB)\n`;
      for (const f of catFiles) {
        report += `  - ${f.name}\n`;
      }
      report += '\n';
    }

    report += `Total: ${files.length} files, ${(totalSize / 1024 / 1024).toFixed(2)}MB\n`;

    return {
      files: [{ name: 'organization-report.txt', mimeType: 'text/plain', bytes: new TextEncoder().encode(report) }],
      summary: `Organized ${files.length} files into ${grouped.size} categories`,
      preview: { kind: 'text' as const, content: report },
    };
  },
};

register(smartOrganizer);
