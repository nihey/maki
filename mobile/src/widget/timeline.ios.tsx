import { HStack, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  background,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  padding,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import { c } from '@/components/ui';
import { iosEntry, widgetKinds, type HomeEntry } from '@/lib/home';
import type { Snapshot, WidgetMachine } from '@/lib/widget';

const palette = {
  paper: c.text,
  dim: c.muted,
  coral: c.red,
  mint: c.green,
  blue: c.review,
  night: c.bg,
  panel: c.panel,
};

// Expo serializes only this function. WidgetKit receives the shared theme
// through props because app code cannot run in the extension.
function HomeWidget(
  data: HomeEntry & { palette: typeof palette },
  env: WidgetEnvironment,
) {
  'widget';
  if (!data.palette) return <Text>Open Maki</Text>;
  const small = env.widgetFamily === 'systemSmall';
  const large = env.widgetFamily === 'systemLarge';
  const { paper, dim, coral, mint, blue, night, panel } = data.palette;
  const overview = data.kind === 'AgentStatus';
  const inbox = data.kind === 'AgentInbox';
  const tint = inbox ? coral : mint;
  const text = (size: number, color: string, bold = false) => [
    font({ size, weight: bold ? 'bold' : 'medium', design: 'monospaced' }),
    foregroundStyle(color),
    lineLimit(1),
  ];
  const take = large ? (overview ? 6 : 8) : small ? 0 : overview ? 1 : 2;
  const rows = data.rows ?? [];
  const counts = data.counts ?? { input: 0, working: 0, idle: 0 };
  const notice = data.title ? data.notice : 'Open Maki';
  const summary = [
    { label: 'Input', n: counts.input, tone: coral },
    { label: 'Working', n: counts.working, tone: mint },
    { label: 'Idle', n: counts.idle, tone: dim },
  ];
  return (
    <VStack
      alignment="leading"
      spacing={small ? 6 : 8}
      modifiers={[
        padding({ all: small ? 12 : 14 }),
        frame({
          maxWidth: Infinity,
          maxHeight: Infinity,
          alignment: 'topLeading',
        }),
        background(night),
        containerBackground(night, 'widget'),
      ]}
    >
      <HStack spacing={6}>
        <Text modifiers={text(13, overview ? paper : tint, true)}>
          {data.title ?? 'Maki'}
        </Text>
        <Spacer />
        {!small && (
          <Text modifiers={text(11, dim)}>{data.machine ?? 'Maki'}</Text>
        )}
      </HStack>
      {notice ? (
        <Text modifiers={text(13, coral, true)}>{notice}</Text>
      ) : overview ? (
        small ? (
          <VStack alignment="leading" spacing={2}>
            {summary.map((item) => (
              <HStack key={item.label}>
                <Text modifiers={text(12, item.tone)}>{item.label}</Text>
                <Spacer />
                <Text modifiers={text(15, paper, true)}>{String(item.n)}</Text>
              </HStack>
            ))}
          </VStack>
        ) : (
          <HStack spacing={6}>
            {summary.map((item) => (
              <VStack
                key={item.label}
                alignment="leading"
                spacing={1}
                modifiers={[
                  frame({ maxWidth: Infinity, alignment: 'leading' }),
                  padding({ horizontal: 8, vertical: 4 }),
                  background(panel),
                ]}
              >
                <Text modifiers={text(10, item.tone)}>{item.label}</Text>
                <Text modifiers={text(18, paper, true)}>{String(item.n)}</Text>
              </VStack>
            ))}
          </HStack>
        )
      ) : (
        <HStack spacing={8}>
          <Text modifiers={text(small ? 29 : 22, tint, true)}>
            {String(data.total)}
          </Text>
          {!small && (
            <Text modifiers={text(11, dim)}>
              {inbox ? 'input or review' : 'working now'}
            </Text>
          )}
        </HStack>
      )}
      {!notice && !overview && small && (
        <Text modifiers={text(11, paper)}>
          {rows[0]?.project ?? 'All clear'}
        </Text>
      )}
      {!notice && !overview && !small && !data.total && (
        <Text modifiers={text(12, dim)}>
          {inbox ? 'All clear' : 'No agents working'}
        </Text>
      )}
      {rows.slice(0, take).map((row, i) => (
        <HStack key={String(i)} spacing={8}>
          <Text modifiers={text(12, paper, true)}>{row.project}</Text>
          <Text modifiers={text(11, dim)}>{row.agent}</Text>
          <Spacer />
          <Text
            modifiers={text(
              11,
              row.label === 'Input'
                ? coral
                : row.label === 'Review'
                  ? blue
                  : row.label === 'Working'
                    ? mint
                    : dim,
              true,
            )}
          >
            {row.label}
          </Text>
        </HStack>
      ))}
      <Spacer minLength={0} />
      <HStack spacing={6}>
        <Text modifiers={text(10, dim)}>
          {small ? (data.machine ?? 'Maki') : 'Maki'}
        </Text>
        <Spacer />
        <Text modifiers={text(10, dim)}>{data.time ?? ''}</Text>
      </HStack>
    </VStack>
  );
}

const widgets = widgetKinds.map((kind) => ({
  kind,
  widget: createWidget(kind, HomeWidget),
}));
export function publishTimeline(machine?: WidgetMachine, snapshot?: Snapshot) {
  for (const { kind, widget } of widgets) {
    const props = { ...iosEntry(kind, machine, snapshot), palette };
    if (!snapshot) {
      widget.updateSnapshot(props);
      continue;
    }
    // No background network reader on iPhone. Age out the display explicitly.
    widget.updateTimeline([
      { date: new Date(snapshot.at), props },
      {
        date: new Date(snapshot.at + 15 * 60_000),
        props: { ...props, notice: 'Open to refresh', rows: [] },
      },
    ]);
  }
}
