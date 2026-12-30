import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import {
  ArrowBigUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Ellipsis,
  Delete,
  ChevronDown,
} from 'lucide-react-native';
import { c, mono, s, tint } from '@/components/ui';
import type { TerminalKey } from '@/lib/terminal-keys';

const directions = [
  ['left', ArrowLeft],
  ['up', ArrowUp],
  ['down', ArrowDown],
  ['right', ArrowRight],
] as const;

type Props = {
  disabled: boolean;
  onSend: (key: TerminalKey) => void;
  children?: ReactNode;
};

export function TerminalKeys({ disabled, onSend, children }: Props) {
  const [shift, setShift] = useState(false);
  const [expanded, setExpanded] = useState(false);

  function send(key: TerminalKey) {
    if (disabled) return;
    setShift(false);
    onSend(key);
  }

  function keycap(
    label: string,
    content: ReactNode,
    press: () => void,
    options: {
      flex?: number;
      color?: string;
      active?: boolean;
      hint?: string;
      hold?: () => void;
      more?: boolean;
      selected?: boolean;
    } = {},
  ) {
    const { flex, active, color = active ? c.accent : c.text, more } = options;
    const locked = disabled && !more;
    return (
      <Pressable
        key={label}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={options.hint}
        accessibilityState={{
          disabled: locked,
          selected: options.selected,
          expanded: more ? expanded : undefined,
        }}
        disabled={locked}
        onPress={press}
        onLongPress={options.hold}
        style={({ pressed }) => [
          s.row,
          {
            flex,
            minHeight: 44,
            minWidth: flex ? 0 : 40,
            paddingHorizontal: flex ? 0 : 9,
            gap: 1,
            justifyContent: 'center',
            borderWidth: 1,
            borderColor: active
              ? c.accent
              : color === c.red
                ? tint(c.red, 0.5)
                : c.line,
            backgroundColor: pressed ? c.elevated : active ? c.select : c.panel,
            opacity: locked ? 0.45 : 1,
          },
        ]}
      >
        {typeof content === 'string' ? (
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={{ fontFamily: mono, fontWeight: '700', fontSize: 13, color }}
          >
            {content}
          </Text>
        ) : (
          content
        )}
      </Pressable>
    );
  }

  return (
    <View style={{ paddingHorizontal: 10, paddingVertical: 7, gap: 5 }}>
      {expanded && (
        <ScrollView
          horizontal
          keyboardShouldPersistTaps="handled"
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 5,
          }}
        >
          {children}
          {keycap('Send Escape', 'Esc', () => send('esc'))}
          {keycap(
            shift ? 'Send Shift+Tab' : 'Send Tab',
            'Tab',
            () => send(shift ? 'shift+tab' : 'tab'),
            { active: shift },
          )}
          {keycap('Send Backspace', <Delete size={18} color={c.text} />, () =>
            send('backspace'),
          )}
          {keycap('Send Enter', 'Enter', () => send('enter'))}
          {keycap('Send y', 'y', () => send('y'))}
          {keycap('Send n', 'n', () => send('n'))}
        </ScrollView>
      )}
      <View style={[s.row, { gap: 4 }]}>
        {keycap('Send Ctrl+C', 'Ctrl+C', () => send('ctrl+c'), {
          flex: 1.65,
          color: c.red,
          hint: 'Interrupts the foreground task.',
        })}
        {keycap('Shift', 'Shift', () => setShift(!shift), {
          flex: 1.4,
          active: shift,
          selected: shift,
          hint: 'Applies to the next arrow or Tab. Tap again to cancel.',
        })}
        {directions.map(([direction, Icon]) => {
          const shifted = `shift+${direction}` as const;
          const name = direction[0].toUpperCase() + direction.slice(1);
          return keycap(
            `Send ${shift ? 'Shift+' : ''}${name} arrow`,
            <>
              {shift && <ArrowBigUp size={12} color={c.accent} />}
              <Icon size={shift ? 16 : 19} color={shift ? c.accent : c.text} />
            </>,
            () => send(shift ? shifted : direction),
            {
              flex: 1,
              active: shift,
              hold: () => send(shifted),
              hint: shift ? undefined : 'Hold to send Shift+' + name + '.',
            },
          );
        })}
        {keycap(
          'More terminal keys',
          expanded ? (
            <ChevronDown color={c.accent} size={18} />
          ) : (
            <Ellipsis color={c.text} size={18} />
          ),
          () => setExpanded(!expanded),
          { more: true, active: expanded, flex: 1 },
        )}
      </View>
    </View>
  );
}
