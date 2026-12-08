import { register } from '../registry';
import { ToolError, type ToolPlugin } from '../types';
import { getFiles, throwIfAborted } from '../lib/values';
import { formatBytes } from '../lib/bytes';
import { withSuffix } from '../lib/result';

/**
 * Strip EXIF metadata from an image.
 *
 * Re-encodes the image through a canvas, which inherently drops EXIF and other
 * metadata. The output is the same format as the input (PNG, JPEG, or WebP).
 *
 * This is a privacy tool: EXIF can contain GPS coordinates, camera model, date,
 * and other sensitive data. Stripping it before sharing is a good practice.
 */
export const imageStripExif: ToolPlugin = {
  id: 'image-strip-exif',
  title: 'Strip EXIF',
  category: 'Image',
  description:
    'Remove EXIF metadata (GPS, camera info, date, etc.) from an image by re-encoding it. Output is the same format as the input.',
  inputs: [
    {
      type: 'file',
      name: 'file',
      label: 'Image file',
      accept: 'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp',
      help: 'Drop a PNG, JPG, or WebP image here.',
    },
  ],
  async run(ctx) {
    const files = getFiles(ctx, 'file');
    const file = files[0]!;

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

    ctx.onProgress(0.7, 'Re-encoding without metadata');

    const ext = file.name.split('.').pop()?.toLowerCase() ?? 'png';
    const mimeType = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : ext === 'webp' ? 'image/webp' : 'image/png';
    const blob = await canvas.convertToBlob({ type: mimeType, quality: 0.92 });
    const buffer = await blob.arrayBuffer();
    const bytes = new Uint8Array(buffer);

    ctx.onProgress(1, 'Done');

    const outputName = withSuffix(file.name, '-noexif', ext === 'jpeg' ? 'jpg' : ext);

    return {
      files: [{ name: outputName, mimeType, bytes }],
      summary: `Stripped EXIF from ${file.name} (${formatBytes(bytes.length)}, ${bitmap.width}×${bitmap.height}). Metadata removed.`,
    };
  },
};

register(imageStripExif);
