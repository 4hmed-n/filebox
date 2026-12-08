import { describe, expect, it } from 'vitest';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { pdfSplit } from '../../src/tools/pdf-split';
import { ToolError } from '../../src/types';
import { abortedContext, makeContext, toolFile } from '../helpers/context';

async function makePdf(pageCount: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pageCount; i += 1) {
    const page = doc.addPage([200, 200]);
    page.drawText(`page ${i + 1}`, { x: 20, y: 100, size: 16, font, color: rgb(0, 0, 0) });
  }
  return new Uint8Array(await doc.save());
}

async function countPages(bytes: Uint8Array): Promise<number> {
  const doc = await PDFDocument.load(bytes);
  return doc.getPageCount();
}

describe('pdf-split run()', () => {
  it('extracts a page range', async () => {
    const pdf = await makePdf(10);
    const { context } = makeContext({ file: [toolFile('doc.pdf', pdf, 'application/pdf')], start: 3, end: 7 });
    const result = await pdfSplit.run(context);
    expect(await countPages(result.files[0]!.bytes)).toBe(5);
    expect(result.summary).toContain('pages 3–7');
    expect(result.summary).toContain('5 pages');
  });

  it('defaults end to the last page when omitted', async () => {
    const pdf = await makePdf(5);
    const { context } = makeContext({ file: [toolFile('doc.pdf', pdf, 'application/pdf')], start: 3 });
    const result = await pdfSplit.run(context);
    expect(await countPages(result.files[0]!.bytes)).toBe(3);
  });

  it('extracts a single page', async () => {
    const pdf = await makePdf(5);
    const { context } = makeContext({ file: [toolFile('doc.pdf', pdf, 'application/pdf')], start: 2, end: 2 });
    const result = await pdfSplit.run(context);
    expect(await countPages(result.files[0]!.bytes)).toBe(1);
    expect(result.summary).toContain('1 page');
  });

  it('rejects a start page beyond the document', async () => {
    const pdf = await makePdf(3);
    const { context } = makeContext({ file: [toolFile('doc.pdf', pdf, 'application/pdf')], start: 10 });
    await expect(pdfSplit.run(context)).rejects.toBeInstanceOf(ToolError);
    await expect(pdfSplit.run(context)).rejects.toThrow(/beyond/);
  });

  it('rejects end before start', async () => {
    const pdf = await makePdf(5);
    const { context } = makeContext({ file: [toolFile('doc.pdf', pdf, 'application/pdf')], start: 4, end: 2 });
    await expect(pdfSplit.run(context)).rejects.toBeInstanceOf(ToolError);
    await expect(pdfSplit.run(context)).rejects.toThrow(/before start/);
  });

  it('rejects a corrupt PDF', async () => {
    const bad = new Uint8Array([0, 1, 2, 3]);
    const { context } = makeContext({ file: [toolFile('bad.pdf', bad, 'application/pdf')], start: 1 });
    await expect(pdfSplit.run(context)).rejects.toBeInstanceOf(ToolError);
    await expect(pdfSplit.run(context)).rejects.toThrow(/Could not read/);
  });

  it('rejects missing input', async () => {
    const { context } = makeContext({});
    await expect(pdfSplit.run(context)).rejects.toBeInstanceOf(ToolError);
  });

  it('clamps end to the document length', async () => {
    const pdf = await makePdf(5);
    const { context } = makeContext({ file: [toolFile('doc.pdf', pdf, 'application/pdf')], start: 3, end: 100 });
    const result = await pdfSplit.run(context);
    expect(await countPages(result.files[0]!.bytes)).toBe(3);
  });

  it('reports progress and finishes at 1', async () => {
    const pdf = await makePdf(3);
    const { context, progress } = makeContext({ file: [toolFile('doc.pdf', pdf, 'application/pdf')], start: 1, end: 2 });
    await pdfSplit.run(context);
    expect(progress.at(-1)).toBe(1);
  });

  it('stops when the run was already cancelled', async () => {
    const pdf = await makePdf(3);
    const { context } = abortedContext({ file: [toolFile('doc.pdf', pdf, 'application/pdf')], start: 1 });
    await expect(pdfSplit.run(context)).rejects.toMatchObject({ name: 'AbortError' });
  });
});
