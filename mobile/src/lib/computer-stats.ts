export type ComputerStats = {
  load1: number | null;
  load5: number | null;
  load15: number | null;
  // Absent on bridges predating the swap fields.
  swapFreeBytes?: number | null;
  swapTotalBytes?: number | null;
  memoryAvailableBytes?: number | null;
  logicalCpus: number | null;
  memoryStallPercent: number | null;
  memoryPressureLevel: 'NORMAL' | 'WARNING' | 'CRITICAL' | null;
};

export function loadText(value: number | null) {
  return value !== null && Number.isFinite(value) && value >= 0
    ? value.toFixed(2)
    : '—';
}

// Only bounded numbers and known levels may cross into the widget extension.
export function pressureText(stats: ComputerStats) {
  switch (stats.memoryPressureLevel) {
    case 'NORMAL':
      return 'normal';
    case 'WARNING':
      return 'warning';
    case 'CRITICAL':
      return 'critical';
  }
  const n = stats.memoryStallPercent;
  return n !== null && Number.isFinite(n) && n >= 0 && n <= 100
    ? n.toFixed(2) + '%'
    : '—';
}

export function sizeText(n?: number | null) {
  if (n == null || !Number.isSafeInteger(n) || n < 0) return '—';
  if (n === 0) return '0 B';
  if (n < 1024 ** 2) return '<1 MiB';
  const units = ['MiB', 'GiB', 'TiB', 'PiB'];
  let size = n / 1024 ** 2;
  let index = 0;
  while (size >= 1024 && index < units.length - 1) {
    size /= 1024;
    index++;
  }
  // Round down so a nearly full pool never appears to have extra space.
  const factor = index && size < 100 ? 10 : 1;
  return Math.floor(size * factor) / factor + ' ' + units[index];
}

function compactLoad(value: number | null) {
  return value !== null && Number.isFinite(value) && value > 9999.99
    ? '9999+'
    : loadText(value);
}

export function computerSummary(stats?: ComputerStats | null) {
  if (!stats) return null;
  return {
    load: [stats.load1, stats.load5, stats.load15].map(compactLoad).join(' '),
    pressure: pressureText(stats),
    swap:
      stats.swapTotalBytes === 0 && stats.swapFreeBytes === 0
        ? 'none'
        : sizeText(stats.swapFreeBytes),
  };
}

export type ComputerSummary = ReturnType<typeof computerSummary>;

export function readingLabel({
  load,
  pressure,
  swap,
}: NonNullable<ComputerSummary>) {
  return (
    'Load averages over 1, 5 and 15 minutes, ' +
    load.split(' ').join(', ') +
    ', memory pressure ' +
    pressure +
    ', swap free ' +
    swap
  );
}
