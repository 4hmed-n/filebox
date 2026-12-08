import { PDFDocument } from 'pdf-lib';
import { register } from '../registry';
import { ToolError, type ToolPlugin } from '../types';
import { getFiles, throwIfAborted } from '../lib/values';
import { formatBytes } from '../lib/bytes';
import { withSuffix } from '../lib/result';

/**
 * Merge multiple PDF files into one.
 *
 * Uses pdf-lib to copy pages from each source into a new document. The output
 * preserves the page order of the inputs (first file's pages, then second, etc.).
 */
export const pdfMerge: ToolPlugin = {
  id: 'pdf-merge',
  title: 'Merge PDFs',
  category: 'PDF',
  description:
    'Combine multiple PDF files into a single document. Pages appear in the order the files were added.',
  inputs: [
    {
      type: 'file',
      name: 'files',
      label: 'PDF files',
      accept: 'application/pdf,.pdf',
      multiple: true,
      help: 'Drop 2 or more PDF files here.',
    },
  ],
  async run(ctx) {
    const files = getFiles(ctx, 'files');
    if (files.length < 2) {
      throw new ToolError('Merge needs at least 2 PDF files. Drop more files on the page.');
    }
    throwIfAborted(ctx.signal);

    const output = await PDFDocument.create();
    let totalPages = 0;

    for (let i = 0; i < files.length; i += 1) {
      throwIfAborted(ctx.signal);
      const file = files[i]!;
      let source: PDFDocument;
      try {
        source = await PDFDocument.load(file.bytes, { ignoreEncryption: false });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new ToolError(`Could not read "${file.name}": ${message}`);
      }
      const pages = await output.copyPages(source, source.getPageIndices());
      for (const page of pages) output.addPage(page);
      totalPages += pages.length;
      ctx.onProgress((i + 1) / files.length, `Merged ${i + 1} of ${files.length}`);
    }

    const bytes = await output.save();
    ctx.onProgress(1, 'Done');

    const firstName = files[0]!.name;
    const outputName = withSuffix(firstName, '-merged', 'pdf');

    return {
      files: [{ name: outputName, mimeType: 'application/pdf', bytes }],
      summary: `Merged ${files.length} files (${totalPages} page${totalPages === 1 ? '' : 's'}, ${formatBytes(bytes.length)}).`,
    };
  },
};

register(pdfMerge);
