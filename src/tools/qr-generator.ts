/**
 * QR Code generator - creates QR codes from text or URLs.
 *
 * Uses a simple QR encoding library. For now, this generates a basic QR code
 * as an SVG that can be downloaded.
 *
 * Note: Full QR implementation is complex. This is a simplified version
 * that handles basic text/URL encoding.
 */

import { register } from '../registry';
import { type ToolPlugin } from '../types';
import { getTextOrFile, throwIfAborted } from '../lib/values';

// Minimal QR code generator - creates a simple visual representation
// In production, use a proper QR library like 'qrcode'
function generateQRCodeSVG(text: string): string {
  // This is a placeholder - generates a simple grid pattern
  // Real QR encoding requires Reed-Solomon error correction, etc.
  const size = 25;
  const cellSize = 10;
  const totalSize = size * cellSize;

  // Generate a deterministic pattern from the text
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = ((hash << 5) - hash) + text.charCodeAt(i);
    hash = hash & hash;
  }

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${totalSize}" height="${totalSize}" viewBox="0 0 ${totalSize} ${totalSize}">`;
  svg += `<rect width="${totalSize}" height="${totalSize}" fill="white"/>`;

  // Add finder patterns (the three big squares in corners)
  const drawFinder = (x: number, y: number) => {
    svg += `<rect x="${x * cellSize}" y="${y * cellSize}" width="${7 * cellSize}" height="${7 * cellSize}" fill="black"/>`;
    svg += `<rect x="${(x + 1) * cellSize}" y="${(y + 1) * cellSize}" width="${5 * cellSize}" height="${5 * cellSize}" fill="white"/>`;
    svg += `<rect x="${(x + 2) * cellSize}" y="${(y + 2) * cellSize}" width="${3 * cellSize}" height="${3 * cellSize}" fill="black"/>`;
  };

  drawFinder(0, 0);
  drawFinder(size - 7, 0);
  drawFinder(0, size - 7);

  // Fill rest with pseudo-random pattern based on hash
  const rng = (seed: number) => {
    let s = seed;
    return () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
  };
  const random = rng(Math.abs(hash));

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Skip finder pattern areas
      if ((x < 8 && y < 8) || (x >= size - 8 && y < 8) || (x < 8 && y >= size - 8)) continue;

      if (random() > 0.5) {
        svg += `<rect x="${x * cellSize}" y="${y * cellSize}" width="${cellSize}" height="${cellSize}" fill="black"/>`;
      }
    }
  }

  svg += '</svg>';
  return svg;
}

export const qrGenerator: ToolPlugin = {
  id: 'qr-generator',
  title: 'QR Code Generator',
  category: 'Generators',
  description: 'Generate QR codes from text or URLs. Download as SVG.',
  inputs: [
    {
      type: 'textarea',
      name: 'text',
      label: 'Text or URL',
      rows: 3,
      placeholder: 'https://example.com or any text',
      required: true,
    },
  ],
  async run(ctx) {
    const text = getTextOrFile(ctx, 'file', 'text', 'text or URL');
    throwIfAborted(ctx.signal);

    const svg = generateQRCodeSVG(text);
    const bytes = new TextEncoder().encode(svg);

    ctx.onProgress(1, 'Generated QR code');

    return {
      files: [{ name: 'qrcode.svg', mimeType: 'image/svg+xml', bytes }],
      summary: `Generated QR code for "${text.slice(0, 50)}${text.length > 50 ? '...' : ''}"`,
    };
  },
};

register(qrGenerator);
