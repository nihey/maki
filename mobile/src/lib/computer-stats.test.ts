import { describe, expect, it } from 'vitest';
import {
  computerSummary,
  pressureText,
  readingLabel,
  sizeText,
  type ComputerStats,
} from './computer-stats';
import { iosEntry, widgetKinds } from './home';
import { snapshotOf } from './widget';
import { statusFromAgents } from './machine-status';

const stats: ComputerStats = {
  load1: 0,
  load5: 1,
  load15: 2,
  logicalCpus: 12,
  memoryStallPercent: 0,
  memoryPressureLevel: null,
  swapFreeBytes: 5.5 * 1024 ** 3,
  swapTotalBytes: 8 * 1024 ** 3,
  memoryAvailableBytes: 12 * 1024 ** 3,
};
const summary = { load: '0.00 1.00 2.00', pressure: '0.00%', swap: '5.5 GiB' };

describe('computer readings', () => {
  it('keeps missing values separate from zeros', () => {
    expect(computerSummary(undefined)).toBeNull();
    expect(computerSummary(stats)).toEqual(summary);
    expect(readingLabel(summary)).toBe(
      'Load averages over 1, 5 and 15 minutes, 0.00, 1.00, 2.00, memory pressure 0.00%, swap free 5.5 GiB',
    );
    expect(
      computerSummary({ ...stats, load1: null, memoryStallPercent: null }),
    ).toEqual({ ...summary, load: '— 1.00 2.00', pressure: '—' });
    expect(
      computerSummary({ ...stats, load1: Infinity, memoryStallPercent: -1 }),
    ).toEqual({ ...summary, load: '— 1.00 2.00', pressure: '—' });
    expect(pressureText({ ...stats, memoryStallPercent: 3.14 })).toBe('3.14%');
    expect(pressureText({ ...stats, memoryStallPercent: 101 })).toBe('—');
    expect(
      pressureText({
        ...stats,
        memoryStallPercent: null,
        memoryPressureLevel: 'WARNING',
      }),
    ).toBe('warning');
  });
  it('distinguishes full, unallocated and unreported swap pools', () => {
    expect(computerSummary({ ...stats, swapFreeBytes: 0 })?.swap).toBe('0 B');
    expect(
      computerSummary({ ...stats, swapFreeBytes: 0, swapTotalBytes: 0 })?.swap,
    ).toBe('none');
    expect(
      computerSummary({
        ...stats,
        swapFreeBytes: undefined,
        swapTotalBytes: undefined,
      }),
    ).toEqual({ ...summary, swap: '—' });
  });
  it('rounds available capacity down and rejects invalid numbers', () => {
    expect(
      [null, undefined, -1, Infinity, NaN, Number.MAX_SAFE_INTEGER + 1].map(
        sizeText,
      ),
    ).toEqual(Array(6).fill('—'));
    expect(
      [
        0,
        1024,
        768 * 1024 ** 2,
        1024 ** 3 - 1,
        8 * 1024 ** 3 - 1,
        1024 ** 4,
      ].map(sizeText),
    ).toEqual(['0 B', '<1 MiB', '768 MiB', '1023 MiB', '7.9 GiB', '1 TiB']);
  });
  it('exposes only the compact reading in the picker and all three iPhone widgets', () => {
    const machine = { name: 'Studio', id: 'private' };
    const snapshot = snapshotOf(
      { agents: [], workspaces: [], computerStats: stats },
      12345,
    );
    expect(statusFromAgents([], stats)).toMatchObject({
      computer: snapshot.computer,
    });
    for (const kind of widgetKinds) {
      const entry = iosEntry(kind, machine, snapshot);
      expect(entry.computer).toEqual(summary);
      expect(JSON.stringify(entry)).not.toMatch(
        /load5|logicalCpus|Bytes|private/,
      );
      expect(iosEntry(kind, machine).computer).toBeNull();
      expect(iosEntry(kind, undefined, snapshot).computer).toBeNull();
    }
  });
  it('bounds the widget text and discards unknown status strings', () => {
    expect(
      computerSummary({
        ...stats,
        load1: 10000,
        memoryPressureLevel: 'private' as never,
        memoryStallPercent: null,
      }),
    ).toEqual({ ...summary, load: '9999+ 1.00 2.00', pressure: '—' });
  });
});
