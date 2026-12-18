// The Play Services barcode reader is Android-only. Keep the camera native
// dependency out of the iOS binary and offer the manual pairing form there.
export function canScan() {
  return false;
}

export async function scanCode(): Promise<string | null> {
  return null;
}
