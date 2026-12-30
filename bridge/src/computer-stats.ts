import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { cpus, loadavg } from 'node:os';
import { promisify } from 'node:util';

type PressureLevel = 'NORMAL' | 'WARNING' | 'CRITICAL';

export function linuxStalls(text: string) {
  // PSI "some" includes time when all tasks were stalled too.
  const value = /^some[ \t]+.*?\bavg60=(\d+(?:\.\d+)?)(?=\s|$)/m.exec(
    text,
  )?.[1];
  return value && Number(value) <= 100 ? Number(value) : null;
}

export function macPressure(text: string): PressureLevel | null {
  switch (text.trim()) {
    case '1':
      return 'NORMAL';
    case '2':
      return 'WARNING';
    case '4':
      return 'CRITICAL';
    default:
      return null;
  }
}

const MiB = 1024 ** 2;

export function linuxLoad(text: string) {
  const fields = text.trim().split(/\s+/, 3);
  if (
    fields.length !== 3 ||
    !fields.every(
      (v) => /^\d+(?:\.\d+)?$/.test(v) && Number.isFinite(Number(v)),
    )
  )
    return null;
  return fields.map(Number);
}

function bytes(n: number) {
  return Number.isSafeInteger(n) && n >= 0 ? n : null;
}

function swap(free: number | null, total: number | null) {
  if (free === null || total === null || free > total) return {};
  return { swapFreeBytes: free, swapTotalBytes: total };
}

export function linuxMemory(text: string) {
  function field(key: string) {
    const match = new RegExp(
      '^' + key + ':[ \\t]+(\\d+)[ \\t]+kB[ \\t]*$',
      'm',
    ).exec(text);
    return match ? bytes(Number(match[1]) * 1024) : null;
  }
  return {
    memoryAvailableBytes: field('MemAvailable'),
    ...swap(field('SwapFree'), field('SwapTotal')),
  };
}

export function macSwap(text: string) {
  // vm.swapusage prints the currently allocated swap pool in MiB.
  const match =
    /^total\s*=\s*(\d+(?:\.\d+)?)M\s+used\s*=\s*\d+(?:\.\d+)?M\s+free\s*=\s*(\d+(?:\.\d+)?)M(?:\s|$)/.exec(
      text.trim(),
    );
  if (!match) return {};
  return swap(
    bytes(Math.round(Number(match[2]) * MiB)),
    bytes(Math.round(Number(match[1]) * MiB)),
  );
}

async function procFile(path: string) {
  return readFile(path, {
    encoding: 'utf8',
    signal: AbortSignal.timeout(750),
  }).catch(() => '');
}

async function sysctl(
  key: 'kern.memorystatus_vm_pressure_level' | 'vm.swapusage',
) {
  const result = await promisify(execFile)('/usr/sbin/sysctl', ['-n', key], {
    timeout: 750,
    maxBuffer: 256,
    env: { LC_ALL: 'C' },
  }).catch(() => null);
  return result?.stdout ?? '';
}

async function sample() {
  // Independent reads keep load and swap available when PSI is disabled.
  const linux = process.platform === 'linux';
  const mac = process.platform === 'darwin';
  const [load, pressure, memory] = await Promise.all([
    linux ? procFile('/proc/loadavg') : '',
    linux
      ? procFile('/proc/pressure/memory')
      : mac
        ? sysctl('kern.memorystatus_vm_pressure_level')
        : '',
    linux ? procFile('/proc/meminfo') : mac ? sysctl('vm.swapusage') : '',
  ]);
  // Use the same rounded kernel readings as Linux htop.
  const [one, five, fifteen] =
    linuxLoad(load) ?? (process.platform === 'win32' ? [] : loadavg());
  const valid = (n?: number) =>
    n !== undefined && Number.isFinite(n) && n >= 0 ? n : null;
  return {
    load1: valid(one),
    load5: valid(five),
    load15: valid(fifteen),
    logicalCpus: cpus().length || null,
    memoryStallPercent: linux ? linuxStalls(pressure) : null,
    memoryPressureLevel: mac ? macPressure(pressure) : null,
    ...(linux ? linuxMemory(memory) : mac ? macSwap(memory) : {}),
  };
}

// Coalesce concurrent widgets, aliased fields and app reads on this bridge.
// Missing kernel support must never make the agent list unavailable.
export function createComputerStats() {
  let last: ReturnType<typeof sample> | undefined;
  let expires = 0;
  return () => {
    const now = performance.now();
    if (!last || now >= expires) {
      last = sample();
      expires = now + 2000;
    }
    return last.catch(() => null);
  };
}
