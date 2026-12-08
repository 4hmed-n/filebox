import { register } from '../registry';
import { ToolError, type ToolPlugin } from '../types';
import { getFiles, getChoiceOr, throwIfAborted } from '../lib/values';
import { formatBytes } from '../lib/bytes';
import { withSuffix } from '../lib/result';

const FORMAT_OPTIONS = [
  { value: 'png', label: 'PNG' },
  { value: 'jpg', label: 'JPEG' },
  { value: 'webp', label: 'WebP' },
] as const;

const FORMAT_VALUES: readonly string[] = FORMAT_OPTIONS.map((o) => o.value);

const MIME_MAP: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
};

/**
 * Convert an image to a different format.
 *
 * Uses OffscreenCanvas + createImageBitmap to decode, then re-encodes in the
 * target format. This inherently drops EXIF and other metadata (which is the
 * desired behavior for format conversion).
 */
export const imageConvert: ToolPlugin = {
  id: 'image-convert',
  title: 'Convert image',
  category: 'Image',
  description:
    'Convert an image between PNG, JPEG, and WebP formats. Metadata (EXIF, etc.) is dropped during conversion.',
  inputs: [
    {
      type: 'file',
      name: 'file',
      label: 'Image file',
      accept: 'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp',
      help: 'Drop a PNG, JPG, or WebP image here.',
    },
    {
      type: 'select',
      name: 'format',
      label: 'Output format',
      options: FORMAT_OPTIONS,
      defaultValue: 'png',
    },
  ],
  async run(ctx) {
    const files = getFiles(ctx, 'file');
    const file = files[0]!;
    const format = getChoiceOr(ctx, 'format', FORMAT_VALUES, 'png');

    throwIfAborted(ctx.signal);

    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(new Blob([file.bytes.buffer as ArrayBuffer]));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new ToolError(`Could not decode "${file.name}": ${message}`);
    }
    throwIfAborted(ctx.signal);

    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx2d = canvas.getContext('2d');
    if (!ctx2d) throw new ToolError('Canvas 2D context not available.');
    ctx2d.drawImage(bitmap, 0, 0);
    bitmap.close();
    throwIfAborted(ctx.signal);

    ctx.onProgress(0.7, 'Encoding output');

    const mimeType = MIME_MAP[format] ?? 'image/png';
    const blob = await canvas.convertToBlob({ type: mimeType, quality: 0.92 });
    const buffer = await blob.arrayBuffer();
    const bytes = new Uint8Array(buffer);

    ctx.onProgress(1, 'Done');

    const outputName = withSuffix(file.name, '', format);

    return {
      files: [{ name: outputName, mimeType, bytes }],
      summary: `Converted ${file.name} → ${format.toUpperCase()} (${formatBytes(bytes.length)}, ${bitmap.width}×${bitmap.height}).`,
    };
  },
};

register(imageConvert);
