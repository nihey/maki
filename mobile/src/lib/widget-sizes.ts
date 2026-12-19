// Placement is controlled by the launcher. Grid labels are example footprints.
export const androidSizes = [
  '1×1',
  '2×1',
  '3×1',
  '4×1',
  '2×2',
  '3×2',
  '4×2',
  '4×3',
  '4×4',
] as const;
export const iosSizes = ['Small', 'Medium', 'Large'] as const;
export type PreviewSize =
  (typeof androidSizes)[number] | (typeof iosSizes)[number];

export function previewBox(size: PreviewSize, available: number) {
  const width = Math.max(1, Math.min(352, Math.floor(available)));
  const side = Math.round((width * 164) / 352);
  if (size === 'Small') return { width: side, height: side };
  if (size === 'Medium') return { width, height: side };
  if (size === 'Large')
    return { width, height: Math.round((width * 376) / 352) };
  const [cols, rows] = size.split('×').map(Number);
  const span = (cells: number) =>
    Math.max(1, Math.round(((width + 12) * cells) / 4 - 12));
  return { width: span(cols), height: span(rows) };
}

export function compactMode(width: number, height: number, fontScale: number) {
  const scale = Math.max(1, fontScale);
  const w = width / scale;
  const h = height / scale;
  if (w < 124) return 'badge';
  if (h < 96) return 'strip';
  if (w < 208) return h >= 122 ? 'stack' : 'strip';
  return 'full';
}

export const badge = (n: number) => (n > 99 ? '99+' : String(n));
