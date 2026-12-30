import { KEYS, SEND_TEXT } from './graphql';

// Herdr emits these exact sequences for Shift+arrow. Existing bridges accept
// them as literal pane input but don't accept the shifted names in sendKeys.
const shiftedArrows = {
  'shift+left': '\x1b[1;2D',
  'shift+up': '\x1b[1;2A',
  'shift+down': '\x1b[1;2B',
  'shift+right': '\x1b[1;2C',
} as const;

export type TerminalKey =
  | 'ctrl+c'
  | 'esc'
  | 'tab'
  | 'shift+tab'
  | 'enter'
  | 'backspace'
  | 'y'
  | 'n'
  | 'left'
  | 'up'
  | 'down'
  | 'right'
  | keyof typeof shiftedArrows;

export function keyMutation(key: TerminalKey, paneId: string, raw: boolean) {
  if (Object.hasOwn(shiftedArrows, key)) {
    const text = shiftedArrows[key as keyof typeof shiftedArrows];
    return { mutation: SEND_TEXT, variables: { paneId, text } };
  }
  return { mutation: KEYS, variables: { target: paneId, keys: [key], raw } };
}

// Show the chord in the offline demo without embedding escape codes in its output.
export function keyPreview(text: string) {
  return (
    Object.entries(shiftedArrows).find(([, seq]) => seq === text)?.[0] ?? text
  );
}
