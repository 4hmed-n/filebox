import { PDFDocument } from 'pdf-lib';
import { register } from '../registry';
import { ToolError, type ToolPlugin } from '../types';
import { getFiles, getNumber, throwIfAborted } from '../lib/values';
import { formatBytes } from '../lib/bytes';
import { withSuffix } from '../lib/result';

/**
 * Split a PDF by page range.
 *
 * Extracts a contiguous range of pages from a single PDF. The output contains
 * only the specified pages, in their original order.
 */
export const pdfSplit: ToolPlugin = {
  id: 'pdf-split',
  title: 'Split PDF',
  category: 'PDF',
  description:
    'Extract a range of pages from a PDF. For example, pages 3–7 from a 20-page document.',
  inputs: [
    {
      type: 'file',
      name: 'file',
      label: 'PDF file',
      accept: 'application/pdf,.pdf',
      help: 'Drop a PDF file here.',
    },
    {
      type: 'number',
      name: 'start',
      label: 'Start page',
      min: 1,
      step: 1,
      defaultValue: 1,
      help: 'First page to keep (1-indexed).',
    },
    {
      type: 'number',
      name: 'end',
      label: 'End page',
      min: 1,
      step: 1,
      help: 'Last page to keep (1-indexed, inclusive). Leave empty for the last page.',
    },
  ],
  async run(ctx) {
    const files = getFiles(ctx, 'file');
    const file = files[0]!;
    const start = getNumber(ctx, 'start', 'Start page');
    const endRaw = ctx.values['end'];
    const end = typeof endRaw === 'number' && Number.isFinite(endRaw) ? endRaw : undefined;

    throwIfAborted(ctx.signal);

    let source: PDFDocument;
    try {
      source = await PDFDocument.load(file.bytes, { ignoreEncryption: false });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new ToolError(`Could not read "${file.name}": ${message}`);
    }
    throwIfAborted(ctx.signal);

    const total = source.getPageCount();
    const startPage = Math.max(1, Math.floor(start));
    const endPage = end !== undefined ? Math.min(total, Math.floor(end)) : total;

    if (startPage > total) {
      throw new ToolError(`Start page ${startPage} is beyond the document length (${total} pages).`);
    }
    if (endPage < startPage) {
      throw new ToolError(`End page ${endPage} is before start page ${startPage}.`);
    }

    const indices: number[] = [];
    for (let p = startPage; p <= endPage; p += 1) indices.push(p - 1);

    const output = await PDFDocument.create();
    const pages = await output.copyPages(source, indices);
    for (const page of pages) output.addPage(page);

    const bytes = await output.save();
    ctx.onProgress(1, 'Done');

    const outputName = withSuffix(file.name, `-pages-${startPage}-${endPage}`, 'pdf');

    return {
      files: [{ name: outputName, mimeType: 'application/pdf', bytes }],
      summary: `Extracted pages ${startPage}–${endPage} (${pages.length} page${pages.length === 1 ? '' : 's'}, ${formatBytes(bytes.length)}) from a ${total}-page PDF.`,
    };
  },
};

register(pdfSplit);
