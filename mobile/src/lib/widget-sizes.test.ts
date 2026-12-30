import { describe, expect, it } from 'vitest';
import config from '../../app.json';
import {
  androidSizes,
  iosSizes,
  previewBox,
  compactMode,
  computerLine,
  badge,
} from './widget-sizes';

describe('home screen sizes', () => {
  it('lets all Android providers shrink to a single cell while keeping a useful default', () => {
    const plugin = config.expo.plugins.find(
      (p) => p[0] === 'react-native-android-widget',
    ) as [string, { widgets: unknown[] }];
    for (const w of plugin[1].widgets)
      expect(w).toMatchObject({
        minWidth: '40dp',
        minHeight: '40dp',
        targetCellWidth: 4,
        targetCellHeight: 2,
        resizeMode: 'horizontal|vertical',
      });
  });
  it('offers all supported iPhone sizes and scales preview boxes on narrow phones', () => {
    expect(iosSizes).toEqual(['Small', 'Medium', 'Large']);
    expect(previewBox('Small', 352)).toEqual({ width: 164, height: 164 });
    expect(previewBox('Medium', 352)).toEqual({ width: 352, height: 164 });
    expect(previewBox('Large', 352)).toEqual({ width: 352, height: 376 });
    for (const label of [...androidSizes, ...iosSizes]) {
      const box = previewBox(label, 260);
      expect(box.width).toBeGreaterThan(0);
      expect(box.width).toBeLessThanOrEqual(260);
      expect(box.height).toBeGreaterThan(0);
    }
  });
  it('uses the available space rather than trusting a nominal grid size', () => {
    expect(
      androidSizes.map((label) => {
        const box = previewBox(label, 352);
        return compactMode(box.width, box.height, 1);
      }),
    ).toEqual([
      'badge',
      'strip',
      'strip',
      'strip',
      'stack',
      'full',
      'full',
      'full',
      'full',
    ]);
    expect(compactMode(40, 40, 1)).toBe('badge');
    expect(compactMode(78, 180, 1)).toBe('badge');
    expect(compactMode(120, 78, 1.6)).toBe('badge');
    expect(compactMode(320, 105, 1.5)).toBe('strip');
    expect(compactMode(360, 330, 1.5)).toBe('full');
  });
  it('keeps counts bounded even for busy machines', () => {
    expect([0, 1, 99, 100, 8000].map(badge)).toEqual([
      '0',
      '1',
      '99',
      '99+',
      '99+',
    ]);
  });
  it('keeps stats out of undersized widgets and reserves room at larger sizes', () => {
    expect(
      androidSizes.map((size) => {
        const { width, height } = previewBox(size, 352);
        return computerLine(width, height, 1);
      }),
    ).toEqual([
      null,
      null,
      'short',
      'wide',
      'stack',
      'short',
      'wide',
      'wide',
      'wide',
    ]);
    expect(computerLine(320, 100, 1)).toBeNull();
    expect(computerLine(320, 155, 1.4)).toBeNull();
    expect(computerLine(352, 170, 1.25)).toBe('short');
  });
});
