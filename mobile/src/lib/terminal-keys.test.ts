import { describe, expect, it } from 'vitest';
import { KEYS, SEND_TEXT } from './graphql';
import { keyMutation, keyPreview } from './terminal-keys';

describe('terminal shortcuts', () => {
  it.each([
    ['shift+left', 'D'],
    ['shift+up', 'A'],
    ['shift+down', 'B'],
    ['shift+right', 'C'],
  ] as const)(
    'sends %s as a single modified key to the chosen pane',
    (key, suffix) => {
      for (const raw of [false, true]) {
        const text = '\x1b[1;2' + suffix;
        expect(keyMutation(key, 'w:chosen', raw)).toEqual({
          mutation: SEND_TEXT,
          variables: { paneId: 'w:chosen', text },
        });
        expect(keyPreview(text)).toBe(key);
      }
    },
  );
  it.each([
    'ctrl+c',
    'left',
    'up',
    'down',
    'right',
    'backspace',
    'shift+tab',
    'esc',
    'tab',
    'enter',
    'y',
    'n',
  ] as const)('keeps %s on the native key path', (key) => {
    for (const raw of [true, false]) {
      expect(keyMutation(key, 'w:chosen', raw)).toEqual({
        mutation: KEYS,
        variables: { target: 'w:chosen', keys: [key], raw },
      });
    }
  });
  it('keeps literal draft text intact in the demo', () => {
    expect(keyPreview('hello')).toBe('hello');
  });
});
