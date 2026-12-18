/// <reference types="node" />
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '..');

function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return tsxFiles(path);
    return path.endsWith('.tsx') ? [path] : [];
  });
}

describe('palette', () => {
  it('keeps colors in the theme', () => {
    const files = tsxFiles(root).filter(
      (file) => !file.endsWith(join('components', 'ui.tsx')),
    );
    expect(files.length).toBeGreaterThan(5);
    for (const file of files)
      expect({
        file,
        colors: readFileSync(file, 'utf8').match(/['"]#[0-9A-Fa-f]{3,8}['"]/g),
      }).toEqual({ file, colors: null });
  });
});

describe('Maki Android identity', () => {
  const app = join(root, '..');
  const { expo } = JSON.parse(readFileSync(join(app, 'app.json'), 'utf8'));
  const plugins = new Map<string, Record<string, unknown>>(
    expo.plugins.filter(Array.isArray),
  );

  it('keeps the installed app, widget and existing links compatible', () => {
    expect(expo.android.package).toBe('io.github.nihey.herdremote');
    expect(expo.scheme).toBe('herdr-mobile');
    expect(plugins.get('react-native-android-widget')?.widgets).toContainEqual(
      expect.objectContaining({ name: 'AgentStatus', label: 'Maki agents' }),
    );
  });

  it('ships both square adaptive layers and matches the splash to the first frame', () => {
    const { foregroundImage, monochromeImage } = expo.android.adaptiveIcon;
    const dims = [foregroundImage, monochromeImage].map((file) => {
      const data = readFileSync(join(app, file));
      return [data.readUInt32BE(16), data.readUInt32BE(20)];
    });
    expect(dims[0][0]).toBeGreaterThan(0);
    expect(dims[0][0]).toBe(dims[0][1]);
    expect(dims[1]).toEqual(dims[0]);
    expect(plugins.get('expo-splash-screen')).toMatchObject({
      image: foregroundImage,
      backgroundColor: expo.backgroundColor,
    });
  });
});
