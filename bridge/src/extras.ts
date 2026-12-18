import { crc32 } from 'node:zlib';
import { randomUUID } from 'node:crypto';
import {
  mkdirSync,
  readdirSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { join, isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';
import { badInput } from './actions.js';
import type { ProjectStore } from './projects.js';

export type Extras = {
  projects?: ProjectStore;
  limits?: ReturnType<typeof quotaReader>;
  images?: ReturnType<typeof imageStore>;
};

const providers = ['Codex', 'Claude', 'Agy · Gemini', 'Agy · Claude/GPT'];
type Value = { left?: number; reset?: number };
type Data = Record<string, Record<string, Value>> & { codexStatus?: string };
// An operator-selected, local Herdr Sidebar installation. No client-supplied
// command or module path. Its poller owns expiry, retries and in-flight reads.
export function quotaReader(source: string) {
  if (!isAbsolute(source))
    throw new Error('Use an absolute quota module path.');
  let poll: ((done: () => void) => Data) | undefined;
  let loading: Promise<void> | undefined;
  return async () => {
    try {
      loading ??= import(pathToFileURL(source).href).then((m) => {
        poll = m.localLimits();
      });
      await loading;
      if (!poll) return [];
      const data = poll(() => {});
      return providers.map((provider) => {
        function remaining(window: string) {
          const q = data[provider]?.[window];
          if (
            typeof q?.left !== 'number' ||
            !(q.left >= 0 && q.left <= 1) ||
            (q.reset != null &&
              (!Number.isFinite(q.reset) || !(q.reset > Date.now() / 1000)))
          )
            return null;
          return q.left * 100;
        }
        const status =
          provider === 'Codex' &&
          [
            'loading',
            'cached',
            'retrying',
            'sign in',
            'no CLI',
            'no data',
          ].includes(data.codexStatus ?? '')
            ? data.codexStatus
            : null;
        return {
          provider,
          fiveHour: remaining('5h'),
          weekly: remaining('7d'),
          status,
        };
      });
    } catch {
      loading = undefined;
      return [];
    }
  };
}
const lifetime = 60 * 60 * 1000;
function expire(path: string, delay: number) {
  const remove = () => {
    try {
      unlinkSync(path);
    } catch {
      /* Already removed or unavailable. */
    }
  };
  if (delay <= 0) remove();
  else setTimeout(remove, delay).unref();
}
// Validate PNG framing and checksums without inflating image data in Node.
function validChunks(bytes: Buffer) {
  let hasPixels = false;
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const length = bytes.readUInt32BE(offset);
    const kind = bytes.toString('latin1', offset + 4, offset + 8);
    const end = offset + 8 + length;
    if (
      end + 4 > bytes.length ||
      crc32(bytes.subarray(offset + 4, end)) !== bytes.readUInt32BE(end)
    )
      return false;
    if (kind === 'IHDR' && offset !== 8) return false;
    if (kind === 'IDAT' && length > 0) hasPixels = true;
    if (kind === 'IEND')
      return hasPixels && length === 0 && end + 4 === bytes.length;
    offset = end + 4;
  }
  return false;
}
export function imageStore(dir: string) {
  mkdirSync(dir, { mode: 0o700, recursive: true });
  const images = () =>
    readdirSync(dir).filter((n) => /^[a-f0-9-]{36}\.png$/.test(n));
  for (const name of images()) {
    const path = join(dir, name);
    expire(path, lifetime - (Date.now() - statSync(path).mtimeMs));
  }
  return (encoded: string) => {
    if (
      encoded.length > 4 * 1024 * 1024 ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)
    )
      badInput('Choose a PNG under 3 MiB.');
    const bytes = Buffer.from(encoded, 'base64');
    if (
      bytes.length < 45 ||
      bytes.toString('base64') !== encoded ||
      bytes.subarray(0, 16).toString('hex') !==
        '89504e470d0a1a0a0000000d49484452' ||
      bytes.subarray(-12).toString('hex') !== '0000000049454e44ae426082' ||
      !bytes.readUInt32BE(16) ||
      !bytes.readUInt32BE(20) ||
      bytes.readUInt32BE(16) * bytes.readUInt32BE(20) > 20000000 ||
      !validChunks(bytes)
    )
      badInput('Choose a smaller, valid PNG.');
    if (images().length >= 24)
      badInput('Too many recent images. Wait for older images to expire.');
    const path = join(dir, randomUUID() + '.png');
    writeFileSync(path, bytes, { mode: 0o600, flag: 'wx' });
    expire(path, lifetime);
    return path;
  };
}
