import { register } from '../registry';
import { ToolError, type ToolPlugin } from '../types';
import { getFiles, getNumber, getChoiceOr, throwIfAborted } from '../lib/values';
import { formatBytes } from '../lib/bytes';
import { withSuffix } from '../lib/result';

const MODE_OPTIONS = [
  { value: 'fit', label: 'Fit within (preserve aspect ratio)' },
  { value: 'exact', label: 'Exact dimensions (stretch)' },
] as const;

const MODE_VALUES: readonly string[] = MODE_OPTIONS.map((o) => o.value);

/**
 * Resize an image to specified dimensions.
 *
 * Uses OffscreenCanvas + createImageBitmap for fast, high-quality resizing.
 * Supports fit-within (preserve aspect ratio) or exact dimensions (stretch).
 */
export const imageResize: ToolPlugin = {
  id: 'image-resize',
  title: 'Resize image',
  category: 'Image',
  description:
    'Resize an image to specified dimensions. Can fit within a bounding box (preserving aspect ratio) or stretch to exact dimensions.',
  inputs: [
    {
      type: 'file',
      name: 'file',
      label: 'Image file',
      accept: 'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp',
      help: 'Drop a PNG, JPG, or WebP image here.',
    },
    {
      type: 'number',
      name: 'width',
      label: 'Width (px)',
      min: 1,
      step: 1,
      help: 'Target width in pixels.',
    },
    {
      type: 'number',
      name: 'height',
      label: 'Height (px)',
      min: 1,
      step: 1,
      help: 'Target height in pixels.',
    },
    {
      type: 'select',
      name: 'mode',
      label: 'Resize mode',
      options: MODE_OPTIONS,
      defaultValue: 'fit',
    },
  ],
  async run(ctx) {
    const files = getFiles(ctx, 'file');
    const file = files[0]!;
    const width = getNumber(ctx, 'width', 'Width');
    const height = getNumber(ctx, 'height', 'Height');
    const mode = getChoiceOr(ctx, 'mode', MODE_VALUES, 'fit');

    throwIfAborted(ctx.signal);

    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(new Blob([file.bytes.buffer as ArrayBuffer]));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new ToolError(`Could not decode "${file.name}": ${message}`);
    }
    throwIfAborted(ctx.signal);

    let targetWidth = Math.max(1, Math.floor(width));
    let targetHeight = Math.max(1, Math.floor(height));

    if (mode === 'fit') {
      const aspect = bitmap.width / bitmap.height;
      const fitWidth = targetWidth;
      const fitHeight = Math.round(fitWidth / aspect);
      if (fitHeight > targetHeight) {
        targetHeight = targetHeight;
        targetWidth = Math.round(targetHeight * aspect);
      } else {
        targetWidth = fitWidth;
        targetHeight = fitHeight;
      }
    }

    const canvas = new OffscreenCanvas(targetWidth, targetHeight);
    const ctx2d = canvas.getContext('2d');
    if (!ctx2d) throw new ToolError('Canvas 2D context not available.');
    ctx2d.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
    bitmap.close();
    throwIfAborted(ctx.signal);

    ctx.onProgress(0.7, 'Encoding output');

    const ext = file.name.split('.').pop()?.toLowerCase() ?? 'png';
    const mimeType = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : ext === 'webp' ? 'image/webp' : 'image/png';
    const blob = await canvas.convertToBlob({ type: mimeType, quality: 0.92 });
    const buffer = await blob.arrayBuffer();
    const bytes = new Uint8Array(buffer);

    ctx.onProgress(1, 'Done');

    const outputName = withSuffix(file.name, `-${targetWidth}x${targetHeight}`, ext === 'jpeg' ? 'jpg' : ext);

    return {
      files: [{ name: outputName, mimeType, bytes }],
      summary: `Resized ${bitmap.width}×${bitmap.height} → ${targetWidth}×${targetHeight} (${formatBytes(bytes.length)}).`,
    };
  },
};

register(imageResize);
