import { expect, it } from 'vitest';
import { pngPayload, pngUri } from './clipboard-image';

it('normalizes Android clipboard line breaks for both the preview and the bridge', () => {
  const raw = 'data:image/png;base64,iVBORw0K\r\nGgo=\n';
  expect(pngPayload(raw)).toBe('iVBORw0KGgo=');
  expect(pngUri(pngPayload(raw))).toBe('data:image/png;base64,iVBORw0KGgo=');
  expect(pngPayload('data:image/jpeg;base64,abc')).toBe('');
});
