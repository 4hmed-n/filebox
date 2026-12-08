import { describe, expect, it } from 'vitest';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { pdfMerge } from '../../src/tools/pdf-merge';
import { ToolError } from '../../src/types';
import { abortedContext, makeContext, toolFile } from '../helpers/context';

async function makePdf(pageCount: number, label = ''): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pageCount; i += 1) {
    const page = doc.addPage([200, 200]);
    page.drawText(`${label}page ${i + 1}`, { x: 20, y: 100, size: 16, font, color: rgb(0, 0, 0) });
  }
  return new Uint8Array(await doc.save());
}

async function countPages(bytes: Uint8Array): Promise<number> {
  const doc = await PDFDocument.load(bytes);
  return doc.getPageCount();
}

describe('pdf-merge run()', () => {
  it('merges two single-page PDFs into a two-page PDF', async () => {
    const a = await makePdf(1, 'A-');
    const b = await makePdf(1, 'B-');
    const { context } = makeContext({ files: [toolFile('a.pdf', a, 'application/pdf'), toolFile('b.pdf', b, 'application/pdf')] });
    const result = await pdfMerge.run(context);
    expect(result.files).toHaveLength(1);
    expect(result.files[0]!.mimeType).toBe('application/pdf');
    expect(await countPages(result.files[0]!.bytes)).toBe(2);
    expect(result.summary).toContain('2 files');
  });

  it('merges three multi-page PDFs preserving order', async () => {
    const a = await makePdf(2, 'A-');
    const b = await makePdf(3, 'B-');
    const c = await makePdf(1, 'C-');
    const { context } = makeContext({
      files: [
        toolFile('a.pdf', a, 'application/pdf'),
        toolFile('b.pdf', b, 'application/pdf'),
        toolFile('c.pdf', c, 'application/pdf'),
      ],
    });
    const result = await pdfMerge.run(context);
    expect(await countPages(result.files[0]!.bytes)).toBe(6);
    expect(result.summary).toContain('6 pages');
  });

  it('rejects fewer than 2 files', async () => {
    const a = await makePdf(1);
    const { context } = makeContext({ files: [toolFile('a.pdf', a, 'application/pdf')] });
    await expect(pdfMerge.run(context)).rejects.toBeInstanceOf(ToolError);
    await expect(pdfMerge.run(context)).rejects.toThrow(/at least 2/);
  });

  it('rejects no files', async () => {
    const { context } = makeContext({});
    await expect(pdfMerge.run(context)).rejects.toBeInstanceOf(ToolError);
  });

  it('rejects a corrupt PDF', async () => {
    const a = await makePdf(1);
    const bad = new Uint8Array([0, 1, 2, 3]);
    const { context } = makeContext({
      files: [toolFile('a.pdf', a, 'application/pdf'), toolFile('bad.pdf', bad, 'application/pdf')],
    });
    await expect(pdfMerge.run(context)).rejects.toBeInstanceOf(ToolError);
    await expect(pdfMerge.run(context)).rejects.toThrow(/Could not read/);
  });

  it('reports progress and finishes at 1', async () => {
    const a = await makePdf(1);
    const b = await makePdf(1);
    const { context, progress } = makeContext({
      files: [toolFile('a.pdf', a, 'application/pdf'), toolFile('b.pdf', b, 'application/pdf')],
    });
    await pdfMerge.run(context);
    expect(progress.length).toBeGreaterThanOrEqual(2);
    expect(progress.at(-1)).toBe(1);
  });

  it('stops when the run was already cancelled', async () => {
    const a = await makePdf(1);
    const b = await makePdf(1);
    const { context } = abortedContext({
      files: [toolFile('a.pdf', a, 'application/pdf'), toolFile('b.pdf', b, 'application/pdf')],
    });
    await expect(pdfMerge.run(context)).rejects.toMatchObject({ name: 'AbortError' });
  });
});
