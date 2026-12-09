// color picker tool - extract dominant colors from images
// uses a simple quantization algorithm, not perfect but works ok

import { register } from '../registry';
import { type ToolPlugin, ToolError } from '../types';
import { getFiles, throwIfAborted } from '../lib/values';

interface Color {
  r: number;
  g: number;
  b: number;
  count: number;
}

export function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map(x => {
    const hex = Math.round(x).toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  }).join('');
}

// super basic color quantization
// groups similar colors together and finds the most common ones
function extractDominantColors(imageData: ImageData, numColors: number = 5): Color[] {
  const data = imageData.data;
  const colorMap = new Map<string, Color>();

  // sample every 10th pixel to speed things up
  for (let i = 0; i < data.length; i += 40) {
    const r = Math.round((data[i] || 0) / 32) * 32;  // quantize to reduce colors
    const g = Math.round((data[i + 1] || 0) / 32) * 32;
    const b = Math.round((data[i + 2] || 0) / 32) * 32;

    const key = `${r},${g},${b}`;
    if (!colorMap.has(key)) {
      colorMap.set(key, { r, g, b, count: 0 });
    }
    colorMap.get(key)!.count++;
  }

  // sort by frequency and take top N
  const sorted = Array.from(colorMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, numColors);

  return sorted;
}

export const colorPicker: ToolPlugin = {
  id: 'color-picker',
  title: 'Color Picker',
  category: 'Image',
  description: 'Extract dominant colors from images. Returns hex codes and RGB values.',
  inputs: [
    {
      type: 'file',
      name: 'file',
      label: 'Image file',
      accept: 'image/*',
      help: 'Select an image to extract colors from',
    },
    {
      type: 'number',
      name: 'numColors',
      label: 'Number of colors',
      min: 1,
      max: 10,
      step: 1,
      defaultValue: 5,
    },
  ],
  async run(ctx) {
    const files = getFiles(ctx, 'file');
    const numColors = Number(ctx.values['numColors']) || 5;

    throwIfAborted(ctx.signal);

    const file = files[0]!;

    // create image and extract colors
    const img = new Image();
    const url = URL.createObjectURL(new Blob([file.bytes.buffer as ArrayBuffer]));

    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Failed to load image'));
      img.src = url;
    });

    throwIfAborted(ctx.signal);

    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx2d = canvas.getContext('2d');
    if (!ctx2d) throw new ToolError('Could not create canvas context');

    ctx2d.drawImage(img, 0, 0);
    const imageData = ctx2d.getImageData(0, 0, canvas.width, canvas.height);

    // Clean up object URL to prevent memory leak
    URL.revokeObjectURL(url);

    const colors = extractDominantColors(imageData, numColors);

    // format output
    let result = `Dominant Colors from ${file.name}:\n\n`;
    colors.forEach((color, i) => {
      const hex = rgbToHex(color.r, color.g, color.b);
      const percentage = ((color.count / (canvas.width * canvas.height / 40)) * 100).toFixed(1);
      result += `${i + 1}. ${hex} - RGB(${color.r}, ${color.g}, ${color.b}) - ${percentage}%\n`;
    });

    URL.revokeObjectURL(url);

    return {
      files: [{ name: 'colors.txt', mimeType: 'text/plain', bytes: new TextEncoder().encode(result) }],
      summary: `Extracted ${colors.length} dominant colors`,
      preview: { kind: 'text' as const, content: result },
    };
  },
};

register(colorPicker);
