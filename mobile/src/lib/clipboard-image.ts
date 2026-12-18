const prefix = 'data:image/png;base64,';
/** Expo on Android uses Base64.DEFAULT, which wraps long lines. */
export function pngPayload(uri: string) {
  if (!uri.startsWith(prefix)) return '';
  return uri.slice(prefix.length).replace(/[\r\n]/g, '');
}
export function pngUri(payload: string) {
  return prefix + payload;
}
