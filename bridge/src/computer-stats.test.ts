import { describe, expect, it } from 'vitest';
import {
  createComputerStats,
  linuxLoad,
  linuxMemory,
  linuxStalls,
  macPressure,
  macSwap,
} from './computer-stats.js';

describe('computer stats', () => {
  it('uses only the first three htop load fields, preserving order and zero', () => {
    expect(linuxLoad('0.00 8.15 4.03 2/123 456\n')).toEqual([0, 8.15, 4.03]);
    for (const text of ['', '1 2', '1 -1 3', '1 2 foo', '1 2 3/4'])
      expect(linuxLoad(text)).toBeNull();
  });
  it('uses available RAM and free swap, independently of cache and raw free RAM', () => {
    expect(
      linuxMemory(
        'MemFree: 123 kB\nMemAvailable: 1048576 kB\nSwapCached: 42 kB\nSwapFree: 1024 kB\nSwapTotal: 8388608 kB\n',
      ),
    ).toEqual({
      memoryAvailableBytes: 1024 ** 3,
      swapFreeBytes: 1024 ** 2,
      swapTotalBytes: 8 * 1024 ** 3,
    });
    expect(linuxMemory('SwapTotal: 0 kB\nSwapFree: 0 kB')).toEqual({
      memoryAvailableBytes: null,
      swapFreeBytes: 0,
      swapTotalBytes: 0,
    });
    for (const line of [
      'SwapTotal: 10 kB',
      'SwapTotal: 10 kB\nSwapFree: 11 kB',
      'SwapTotal: 10 kB\nSwapFree: -1 kB',
      'SwapTotal: 10 kB\nSwapFree: 2 MB',
    ]) {
      expect(linuxMemory(line)).toEqual({ memoryAvailableBytes: null });
    }
  });
  it('parses currently allocated macOS swap in MiB and rejects malformed output', () => {
    expect(
      macSwap(
        'total = 4096.00M  used = 3327.50M  free = 768.50M  (encrypted)\n',
      ),
    ).toEqual({
      swapFreeBytes: 768.5 * 1024 ** 2,
      swapTotalBytes: 4 * 1024 ** 3,
    });
    expect(macSwap('total = 1024.00M used = 1024.00M free = 0.00M')).toEqual({
      swapFreeBytes: 0,
      swapTotalBytes: 1024 ** 3,
    });
    expect(macSwap('total = 1.00M used = 0M free = 2M')).toEqual({});
    expect(macSwap('')).toEqual({});
  });
  it('reads the one-minute PSI some window even with a different full reading', () => {
    expect(
      linuxStalls(
        'some avg10=0.10 avg60=2.34 avg300=9.11 total=234\nfull avg10=0.00 avg60=0.96 avg300=0.08 total=10\n',
      ),
    ).toBe(2.34);
    expect(linuxStalls('some avg60=0.00\n')).toBe(0);
    expect(linuxStalls('some avg60=100.00')).toBe(100);
  });
  it.each([
    '',
    'some avg10=1\nfull avg60=30.0',
    'full avg60=1',
    'some avg60=101',
    'some avg60=-1',
    'some avg60=0.1bad',
    'some avg60=NaN',
  ])('rejects unavailable or invalid PSI %s', (text) => {
    expect(linuxStalls(text)).toBeNull();
  });
  it('only accepts known macOS pressure flags', () => {
    expect(
      ['1\n', '2', '4', '', '3', '0', 'warning', '2 error'].map(macPressure),
    ).toEqual(['NORMAL', 'WARNING', 'CRITICAL', null, null, null, null, null]);
  });
  it('shares one host sample across concurrent reads', async () => {
    const stats = createComputerStats();
    const [a, b] = await Promise.all([stats(), stats()]);
    expect(a).not.toBeNull();
    expect(a).toBe(b);
  });
});
