import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { c, s } from '@/components/ui';
import {
  computerSummary,
  readingLabel,
  sizeText,
  type ComputerStats,
} from '@/lib/computer-stats';

export function ComputerReading({ stats }: { stats: ComputerStats }) {
  const [expanded, setExpanded] = useState(false);
  const Chevron = expanded ? ChevronUp : ChevronDown;
  const summary = computerSummary(stats)!;
  const { load, pressure, swap } = summary;
  const color =
    pressure === 'critical'
      ? c.red
      : pressure === 'warning'
        ? c.amber
        : pressure === 'normal'
          ? c.green
          : pressure === '—'
            ? c.dim
            : c.review;
  const reading = { color: c.text, fontWeight: '700' as const };
  const row = [s.between, { flexWrap: 'wrap' as const, rowGap: 2 }];
  const available = sizeText(stats.memoryAvailableBytes);
  return (
    <View style={{ backgroundColor: c.panel, paddingHorizontal: 10 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={'Computer details, ' + readingLabel(summary)}
        onPress={() => setExpanded((open) => !open)}
        style={({ pressed }) => [
          s.row,
          { minHeight: 44, paddingVertical: 9, opacity: pressed ? 0.65 : 1 },
        ]}
      >
        <View style={{ flex: 1, gap: 4 }}>
          <View style={row}>
            <Text style={s.muted}>Load 1/5/15m</Text>
            <Text style={[s.body, reading]}>{load}</Text>
          </View>
          <View style={row}>
            <Text style={s.muted}>
              Memory pressure{' '}
              <Text style={[reading, { color }]}>{pressure}</Text>
            </Text>
            <Text style={s.muted}>
              Swap free <Text style={reading}>{swap}</Text>
            </Text>
          </View>
        </View>
        <Chevron color={c.muted} size={14} />
      </Pressable>
      {expanded && (
        <View style={{ gap: 8, paddingBottom: 12 }}>
          <View style={s.divider} />
          <View style={row}>
            <Text style={[s.body, reading]}>Load average</Text>
            {!!stats.logicalCpus && (
              <Text style={s.muted}>
                {stats.logicalCpus} logical{' '}
                {stats.logicalCpus === 1 ? 'CPU' : 'CPUs'}
              </Text>
            )}
          </View>
          <Text style={s.muted}>
            From left to right, the average system load over 1, 5 and 15
            minutes.
          </Text>
          {available !== '—' && (
            <View style={row}>
              <Text style={s.muted}>RAM available</Text>
              <Text style={[s.muted, reading]}>{available}</Text>
            </View>
          )}
          <View style={row}>
            <Text style={s.muted}>Swap free / total</Text>
            <Text style={[s.muted, reading]}>
              {swap === 'none'
                ? 'No swap allocated'
                : swap === '—'
                  ? 'Unavailable'
                  : swap + ' / ' + sizeText(stats.swapTotalBytes)}
            </Text>
          </View>
          <Text style={s.muted}>
            {pressure === '—'
              ? 'Memory pressure is unavailable on this computer.'
              : stats.memoryPressureLevel
                ? 'macOS reports memory pressure as normal, warning or critical. The swap pool can grow as needed.'
                : 'Memory pressure is the share of time that at least one task waited for memory over the last minute (Linux PSI).'}
          </Text>
        </View>
      )}
    </View>
  );
}
