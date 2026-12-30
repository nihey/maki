// Widget trees are built by calling these functions directly: no hooks, no
// fragments, and no React Compiler memoization.
'use no memo';
import {
  FlexWidget,
  ImageWidget,
  TextWidget,
  type ColorProp,
} from 'react-native-android-widget';
import { focusRows, titles, type WidgetKind } from '@/lib/home';
import {
  compactMode,
  badge,
  computerLine,
  readingHeight,
} from '@/lib/widget-sizes';
import { readingLabel, type ComputerSummary } from '@/lib/computer-stats';
import brand from '../../assets/maki.png';
import { c, tint, toneColor } from '@/components/ui';
import {
  agentLink,
  clock,
  layoutFor,
  SIZES,
  type Group,
  type Row,
  type Snapshot,
  type WidgetState,
} from '@/lib/widget';

// The widget library loads fonts by file name from assets/fonts (app.json).
const REGULAR = 'JetBrainsMono-Medium';
// Keep the pixel face for headings. JetBrains Mono keeps 3/8 and 0/6/9 distinct.
const BOLD = 'JetBrainsMono-Bold';
const color = (value: string) => value as ColorProp;
const GROUPS: { group: Group; glyph: string; label: string; tone: string }[] = [
  { group: 'input', glyph: '●', label: 'input', tone: c.red },
  { group: 'working', glyph: '◐', label: 'working', tone: c.green },
  { group: 'idle', glyph: '○', label: 'idle', tone: c.dim },
];

type Props = {
  kind?: WidgetKind;
  state: WidgetState;
  width: number;
  height: number;
  fontScale?: number;
};

function widgetReading(
  state: WidgetState,
  width: number,
  height: number,
  scale: number,
) {
  if (
    state.kind !== 'machine' ||
    state.problem ||
    state.refreshing ||
    !state.snapshot?.computer
  )
    return null;
  const line = computerLine(width, height, scale);
  return line && ({ line, computer: state.snapshot.computer } as const);
}

function Reading({
  line,
  computer,
  scale,
}: {
  line: NonNullable<ReturnType<typeof computerLine>>;
  computer: NonNullable<ComputerSummary>;
  scale: number;
}) {
  const { load, pressure, swap } = computer;
  const stacked = line === 'stack';
  const wide = line === 'wide';
  const labelStyle = {
    fontFamily: REGULAR,
    fontSize: wide ? 11 : 10,
    color: color(c.muted),
  };
  const valueStyle = {
    fontFamily: BOLD,
    fontSize: wide ? 12 : 11,
    color: color(c.text),
  };
  // Fit three unusually long averages without shrinking typical readings.
  const loadSize =
    stacked && load.length > 21
      ? 9
      : !wide && load.length > 19
        ? 10
        : valueStyle.fontSize;
  const pressureColor =
    pressure === 'critical'
      ? c.red
      : pressure === 'warning'
        ? c.amber
        : c.review;
  return (
    <FlexWidget
      style={{
        width: 'match_parent',
        height: readingHeight[line] * scale,
        flexDirection: 'column',
        alignItems: 'flex-start',
        justifyContent: 'center',
      }}
      clickAction="OPEN_APP"
      accessibilityLabel={readingLabel(computer)}
    >
      <FlexWidget
        style={{
          flexDirection: stacked ? 'column' : 'row',
          alignItems: stacked ? 'flex-start' : 'center',
          flexGap: stacked ? 0 : 8,
        }}
      >
        <TextWidget text="Load 1/5/15m" style={labelStyle} maxLines={1} />
        <TextWidget
          text={load}
          style={{ ...valueStyle, fontSize: loadSize }}
          maxLines={1}
        />
      </FlexWidget>
      <FlexWidget
        style={{
          flexDirection: stacked ? 'column' : 'row',
          width: 'match_parent',
          flexGap: stacked ? 0 : 10,
        }}
      >
        <FlexWidget
          style={{ flexDirection: 'row', alignItems: 'center', flexGap: 4 }}
        >
          <TextWidget
            text={wide ? 'Memory pressure' : 'Pressure'}
            style={labelStyle}
            maxLines={1}
          />
          <TextWidget
            text={pressure}
            style={{ ...valueStyle, color: color(pressureColor) }}
            maxLines={1}
          />
        </FlexWidget>
        <FlexWidget
          style={{ flexDirection: 'row', alignItems: 'center', flexGap: 4 }}
        >
          <TextWidget text="Swap free" style={labelStyle} maxLines={1} />
          <TextWidget text={swap} style={valueStyle} maxLines={1} />
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
}

export function AgentsWidget({
  state,
  width,
  height,
  fontScale = 1,
  kind = 'AgentStatus',
}: Props) {
  const mode = compactMode(width, height, fontScale);
  if (mode !== 'full')
    return (
      <CompactWidget {...{ state, width, height, fontScale, kind, mode }} />
    );
  if (kind !== 'AgentStatus')
    return (
      <FocusWidget
        kind={kind}
        state={state}
        width={width}
        height={height}
        fontScale={fontScale}
      />
    );
  const snapshot = state.kind === 'machine' ? state.snapshot : null;
  const scale = Math.max(1, fontScale);
  const reading = widgetReading(state, width, height, scale);
  const layout = layoutFor(
    width,
    height - (reading ? readingHeight[reading.line] * scale : 0),
    snapshot?.rows.length ?? 0,
    fontScale,
  );
  const stale = state.kind === 'machine' && !!state.problem;
  // Text is sized in sp, so boxes grow with the user's font size.
  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'column',
        backgroundColor: color(c.widget),
        borderRadius: 6,
        borderWidth: 1,
        borderColor: color(c.frame),
        padding: SIZES.padding,
      }}
    >
      <Header state={state} showBrand={width / scale >= 280} scale={scale} />
      {state.kind !== 'machine' || !snapshot ? (
        <Message state={state} />
      ) : (
        <Counters
          snapshot={snapshot}
          labels={layout.labels}
          stale={stale}
          scale={scale}
        />
      )}
      {!!reading && <Reading {...reading} scale={scale} />}
      {/* The widget library has no fragments: siblings only. */}
      {layout.mode === 'list' && state.kind === 'machine' && snapshot && (
        <FlexWidget
          style={{
            width: 'match_parent',
            flexDirection: 'column',
            marginTop: SIZES.gap,
          }}
        >
          {snapshot.rows.slice(0, layout.shown).map((row) => (
            <AgentRow
              key={row.paneId}
              row={row}
              machineId={state.machine.id}
              stale={stale}
              height={SIZES.row * scale}
            />
          ))}
          {!!layout.more && (
            <TextWidget
              text={`+${layout.more} more`}
              clickAction="OPEN_APP"
              accessibilityLabel={`Open Maki, ${layout.more} more agents`}
              style={{
                fontFamily: REGULAR,
                fontSize: 11,
                color: color(c.dim),
                paddingLeft: 20,
                paddingVertical: 3,
              }}
            />
          )}
          {!snapshot.rows.length && (
            <TextWidget
              text="no agents running"
              clickAction="OPEN_APP"
              style={{
                fontFamily: REGULAR,
                fontSize: 12,
                color: color(c.dim),
                paddingVertical: 3,
              }}
            />
          )}
        </FlexWidget>
      )}
    </FlexWidget>
  );
}

function Header({
  showBrand,
  state,
  scale,
}: {
  state: WidgetState;
  showBrand: boolean;
  scale: number;
}) {
  const machine = state.kind === 'machine' ? state : null;
  const status = !machine
    ? ''
    : machine.problem === 'rejected'
      ? 'token rejected'
      : machine.problem
        ? machine.snapshot
          ? `offline · last ${clock(machine.snapshot.at)}`
          : 'offline'
        : machine.snapshot
          ? clock(machine.snapshot.at)
          : '';
  // Not while redrawing an older snapshot: it may be minutes old.
  const connected =
    !!machine && !machine.problem && !machine.refreshing && !!machine.snapshot;
  return (
    <FlexWidget
      style={{
        width: 'match_parent',
        height: SIZES.header * scale,
        flexDirection: 'row',
        alignItems: 'center',
      }}
    >
      <FlexWidget
        clickAction="OPEN_APP"
        accessibilityLabel="Open Maki"
        style={{
          flex: 1,
          height: 'match_parent',
          flexDirection: 'row',
          alignItems: 'center',
        }}
      >
        {showBrand && (
          <ImageWidget
            image={brand}
            imageWidth={61}
            imageHeight={18}
            style={{ marginRight: 10 }}
          />
        )}
        <TextWidget
          text={connected ? '●' : '○'}
          style={{
            fontFamily: REGULAR,
            fontSize: 10,
            color: color(
              connected ? c.green : machine?.problem ? c.amber : c.dim,
            ),
            marginRight: 6,
          }}
        />
        <TextWidget
          text={machine ? machine.machine.name : showBrand ? 'Agents' : 'Maki'}
          maxLines={1}
          truncate="END"
          style={{ fontFamily: BOLD, fontSize: 12, color: color(c.text) }}
        />
        {!!status && (
          <TextWidget
            text={` · ${status}`}
            maxLines={1}
            truncate="END"
            style={{
              fontFamily: REGULAR,
              fontSize: 11,
              color: color(machine?.problem ? c.amber : c.dim),
            }}
          />
        )}
      </FlexWidget>
      {!!machine && (
        <TextWidget
          text={machine.refreshing ? '…' : '↻'}
          clickAction="REFRESH"
          accessibilityLabel="Refresh agents"
          style={{
            width: 36,
            height: 'match_parent',
            textAlign: 'right',
            fontFamily: BOLD,
            fontSize: 15,
            color: color(c.accent),
          }}
        />
      )}
    </FlexWidget>
  );
}

// Small footprints use one tap target. An offline snapshot never looks live.
function CompactWidget({
  state,
  width,
  height,
  kind,
  fontScale = 1,
  mode,
}: Props & {
  kind: WidgetKind;
  mode: Exclude<ReturnType<typeof compactMode>, 'full'>;
}) {
  const scale = Math.max(1, fontScale);
  const w = width / scale,
    h = height / scale;
  const machine = state.kind === 'machine' ? state : null;
  const snapshot = machine?.snapshot;
  const overview = kind === 'AgentStatus';
  const inbox = kind === 'AgentInbox';
  const title = overview ? 'Agents' : titles[kind];
  const tone = overview ? c.text : inbox ? c.red : c.green;
  const rows = snapshot ? focusRows(snapshot, kind) : [];
  const note = !machine
    ? state.kind === 'unpaired'
      ? 'Pair'
      : 'Open'
    : machine.problem === 'rejected'
      ? 'Pair'
      : machine.problem
        ? 'Offline'
        : !snapshot
          ? '…'
          : '';
  const label = note || title;
  const total = badge(rows.length);
  const mono = (fontSize: number, tint: string, bold = false) => ({
    fontFamily: bold ? BOLD : REGULAR,
    fontSize,
    color: color(tint),
  });
  const description = note
    ? label
    : overview && snapshot
      ? GROUPS.map((g) => snapshot.counts[g.group] + ' ' + g.label).join(', ')
      : rows.length + ' ' + title;
  const tiny = w < 54 || h < 52;
  const stacked = mode === 'stack';
  const reading = widgetReading(state, width, height, scale);
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      accessibilityLabel={
        'Open Maki. ' +
        description +
        (reading ? '. ' + readingLabel(reading.computer) : '')
      }
      style={{
        width: 'match_parent',
        height: 'match_parent',
        backgroundColor: color(overview ? c.widget : c.bg),
        borderRadius: 14,
        borderWidth: 1,
        borderColor: color(c.frame),
        padding: stacked ? (reading ? 7 : 10) : reading ? 6 : 2,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'column',
      }}
    >
      {note || !snapshot ? (
        <TextWidget
          text={w < 52 && note === 'Offline' ? '!' : note}
          style={mono(w < 52 ? 11 : 14, c.amber, true)}
          maxLines={1}
        />
      ) : mode === 'badge' ? (
        <FlexWidget style={{ flexDirection: 'column', alignItems: 'center' }}>
          <TextWidget
            text={total}
            maxLines={1}
            style={mono(
              tiny
                ? Math.max(
                    9,
                    Math.min(
                      16,
                      Math.floor(w / (total.length * 0.8)),
                      Math.floor(h / 2),
                    ),
                  )
                : 22,
              tone,
              true,
            )}
          />
          {!tiny && (
            <TextWidget
              text={w < 75 && inbox ? 'Inbox' : title}
              maxLines={1}
              style={mono(10, tone)}
            />
          )}
        </FlexWidget>
      ) : (
        <FlexWidget
          style={{
            flexDirection: stacked ? 'column' : 'row',
            alignItems: 'center',
            justifyContent: 'center',
            width: 'match_parent',
          }}
        >
          {stacked && (
            <TextWidget
              text={title}
              style={{
                ...mono(13, tone, true),
                width: 'match_parent',
                marginBottom: 4,
              }}
            />
          )}
          {!stacked && w >= 224 && (
            <TextWidget
              text={clock(snapshot.at)}
              style={{ ...mono(11, c.muted, true), marginRight: 14 }}
            />
          )}
          {overview ? (
            GROUPS.map(({ group, glyph, tone, label }) => (
              <FlexWidget
                key={group}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  ...(stacked
                    ? {
                        width: 'match_parent',
                        height: (reading ? 16 : 23) * scale,
                      }
                    : { flex: 1 }),
                }}
              >
                <TextWidget
                  text={stacked || w >= 336 ? glyph + ' ' + label : glyph}
                  maxLines={1}
                  style={mono(11, tone)}
                />
                {stacked && <FlexWidget style={{ flex: 1 }} />}
                <TextWidget
                  text={badge(snapshot.counts[group])}
                  maxLines={1}
                  style={{
                    ...mono(w < 166 ? 11 : 14, c.text, true),
                    marginLeft: 4,
                  }}
                />
              </FlexWidget>
            ))
          ) : (
            <FlexWidget
              style={{
                flexDirection: stacked ? 'column' : 'row',
                alignItems: stacked ? 'flex-start' : 'center',
                ...(stacked ? { width: 'match_parent' } : {}),
              }}
            >
              <TextWidget
                text={total}
                style={mono(stacked ? 24 : 17, tone, true)}
              />
              <TextWidget
                text={
                  stacked
                    ? (rows[0]?.project ?? (inbox ? 'All clear' : 'No jobs'))
                    : title
                }
                maxLines={1}
                truncate="END"
                style={{
                  ...mono(13, c.text, true),
                  marginLeft: stacked ? 0 : 8,
                }}
              />
              {stacked && h >= (reading ? 201 : 145) && !!rows[0]?.detail && (
                <TextWidget
                  text={rows[0].detail}
                  maxLines={1}
                  truncate="END"
                  style={mono(11, c.muted)}
                />
              )}
            </FlexWidget>
          )}
          {stacked && (
            <TextWidget
              text={clock(snapshot.at) + ' · ' + machine?.machine.name}
              maxLines={1}
              truncate="END"
              style={{
                ...mono(10, c.muted, true),
                marginTop: 5,
                width: 'match_parent',
              }}
            />
          )}
        </FlexWidget>
      )}
      {!!reading && <Reading {...reading} scale={scale} />}
    </FlexWidget>
  );
}

function Counters({
  snapshot,
  labels,
  stale,
  scale,
}: {
  snapshot: Snapshot;
  labels: boolean;
  stale: boolean;
  scale: number;
}) {
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      accessibilityLabel={`Open Maki: ${snapshot.counts.input} need input, ${snapshot.counts.working} working, ${snapshot.counts.idle} idle`}
      style={{
        width: 'match_parent',
        height: SIZES.counters * scale,
        flexDirection: 'row',
        flexGap: SIZES.gap,
        marginTop: SIZES.gap,
      }}
    >
      {GROUPS.map(({ group, glyph, label, tone }) => (
        <FlexWidget
          key={group}
          style={{
            flex: 1,
            height: 'match_parent',
            flexDirection: 'column',
            justifyContent: 'center',
            backgroundColor: color(c.panel),
            borderRadius: 0,
            paddingHorizontal: 8,
          }}
        >
          <TextWidget
            text={labels ? `${glyph} ${label}` : glyph}
            maxLines={1}
            style={{
              fontFamily: REGULAR,
              fontSize: 10,
              color: color(stale ? c.dim : tone),
            }}
          />
          <TextWidget
            text={String(snapshot.counts[group])}
            style={{
              fontFamily: BOLD,
              fontSize: 18,
              color: color(stale ? c.muted : c.text),
            }}
          />
        </FlexWidget>
      ))}
    </FlexWidget>
  );
}

function AgentRow({
  row,
  machineId,
  stale,
  height,
}: {
  row: Row;
  machineId: string;
  stale: boolean;
  height: number;
}) {
  const attention = row.mark.tone === 'red' && !stale;
  return (
    <FlexWidget
      {...(stale
        ? { clickAction: 'OPEN_APP' as const }
        : {
            clickAction: 'OPEN_URI' as const,
            clickActionData: { uri: agentLink(machineId, row.paneId) },
          })}
      accessibilityLabel={`Open ${row.heading}, ${row.mark.label}`}
      style={{
        width: 'match_parent',
        height,
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 4,
        paddingHorizontal: 4,
        ...(attention ? { backgroundColor: color(tint(c.red, 0.1)) } : {}),
      }}
    >
      <TextWidget
        text={row.mark.glyph}
        style={{
          width: 16,
          fontFamily: REGULAR,
          fontSize: 12,
          color: color(stale ? c.dim : toneColor(row.mark.tone)),
        }}
      />
      <TextWidget
        text={row.heading}
        maxLines={1}
        truncate="END"
        style={{
          fontFamily: BOLD,
          fontSize: 12,
          color: color(stale ? c.muted : c.text),
        }}
      />
      {!!row.detail && (
        <FlexWidget style={{ flex: 1 }}>
          <TextWidget
            text={`  ${row.detail}`}
            maxLines={1}
            truncate="END"
            style={{ fontFamily: REGULAR, fontSize: 11, color: color(c.dim) }}
          />
        </FlexWidget>
      )}
    </FlexWidget>
  );
}

function Message({ state }: { state: WidgetState }) {
  const [title, hint] =
    state.kind === 'unpaired'
      ? ['pair a computer', 'open Maki to pair one']
      : state.kind === 'unreadable'
        ? ['open Maki', 'saved machines could not be read']
        : state.problem === 'rejected'
          ? ['pairing token rejected', 'open Maki to pair again']
          : state.problem
            ? [
                `can't reach ${state.machine.name}`,
                'check tailscale and the bridge · tap ↻',
              ]
            : [`checking ${state.machine.name}…`, ''];
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      accessibilityLabel={`${title}. Open Maki`}
      style={{
        width: 'match_parent',
        flex: 1,
        flexDirection: 'column',
        justifyContent: 'center',
      }}
    >
      <TextWidget
        text={title}
        maxLines={1}
        truncate="END"
        style={{ fontFamily: BOLD, fontSize: 13, color: color(c.text) }}
      />
      {!!hint && (
        <TextWidget
          text={hint}
          maxLines={2}
          style={{
            fontFamily: REGULAR,
            fontSize: 11,
            color: color(c.dim),
            marginTop: 2,
          }}
        />
      )}
    </FlexWidget>
  );
}

function FocusWidget({
  state,
  width,
  height,
  fontScale = 1,
  kind,
}: Props & { kind: WidgetKind }) {
  const scale = Math.max(1, fontScale);
  const machine = state.kind === 'machine' ? state : null;
  const snapshot = machine?.snapshot;
  const stale = !!machine?.problem;
  const inbox = kind === 'AgentInbox';
  const accent = stale ? c.dim : inbox ? c.red : c.green;
  const rows = snapshot ? focusRows(snapshot, kind) : [];
  const rowHeight = 28 * scale;
  const reading = widgetReading(state, width, height, scale);
  const capacity = Math.max(
    0,
    Math.floor(
      (height -
        20 -
        (54 + (reading ? readingHeight[reading.line] : 0)) * scale) /
        rowHeight,
    ),
  );
  const narrow = width / scale < 226;
  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        backgroundColor: color(c.bg),
        borderColor: color(c.frame),
        borderWidth: 1,
        borderRadius: 14,
        padding: 10,
        flexDirection: 'column',
      }}
    >
      <FlexWidget
        style={{
          flexDirection: 'row',
          width: 'match_parent',
          height: 28 * scale,
          alignItems: 'center',
        }}
      >
        <FlexWidget
          clickAction="OPEN_APP"
          accessibilityLabel={'Open Maki, ' + titles[kind]}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}
        >
          <TextWidget
            text={titles[kind]}
            style={{
              fontFamily: 'PixelifySans-Bold',
              color: color(accent),
              fontSize: narrow ? 15 : 19,
            }}
            maxLines={1}
          />
          {!!snapshot && (
            <TextWidget
              text={String(rows.length)}
              style={{
                fontFamily: BOLD,
                fontSize: 13,
                color: color(accent),
                backgroundColor: color(c.elevated),
                paddingHorizontal: 6,
                marginLeft: 8,
                borderRadius: 4,
              }}
            />
          )}
        </FlexWidget>
        {!!machine && (
          <TextWidget
            text={machine.refreshing ? '…' : '↻'}
            clickAction="REFRESH"
            accessibilityLabel="Refresh agents"
            style={{
              fontFamily: BOLD,
              fontSize: 17,
              width: 32,
              textAlign: 'right',
              color: color(c.muted),
            }}
          />
        )}
      </FlexWidget>
      {machine && snapshot ? (
        <FlexWidget
          style={{ width: 'match_parent', flex: 1, flexDirection: 'column' }}
        >
          <TextWidget
            maxLines={1}
            truncate="END"
            text={
              (stale
                ? (machine.problem === 'rejected'
                    ? 'Token rejected'
                    : 'Offline') + ' · '
                : '') +
              clock(snapshot.at) +
              ' · ' +
              machine.machine.name
            }
            clickAction="OPEN_APP"
            style={{
              height: 24 * scale,
              fontFamily: REGULAR,
              fontSize: 11,
              color: color(stale ? c.amber : c.dim),
            }}
          />
          {!!reading && <Reading {...reading} scale={scale} />}
          {capacity > 0 && !rows.length && (
            <TextWidget
              text={
                stale
                  ? 'Open Maki to retry'
                  : inbox
                    ? 'All clear'
                    : 'No agents working'
              }
              clickAction="OPEN_APP"
              style={{
                color: color(c.muted),
                fontFamily: REGULAR,
                fontSize: 12,
              }}
            />
          )}
          {rows.slice(0, capacity).map((row) => (
            <FlexWidget
              key={row.paneId}
              {...(stale
                ? { clickAction: 'OPEN_APP' as const }
                : {
                    clickAction: 'OPEN_URI' as const,
                    clickActionData: {
                      uri: agentLink(machine.machine.id, row.paneId),
                    },
                  })}
              accessibilityLabel={[
                row.heading,
                row.detail,
                row.mark.label,
              ].join(', ')}
              style={{
                height: rowHeight,
                width: 'match_parent',
                flexDirection: 'row',
                alignItems: 'center',
                paddingHorizontal: 5,
                backgroundColor: color(c.panel),
                borderBottomWidth: 2,
                borderBottomColor: color(c.bg),
              }}
            >
              <TextWidget
                text={row.mark.glyph}
                style={{
                  width: 17,
                  fontFamily: REGULAR,
                  fontSize: 12,
                  color: color(stale ? c.dim : toneColor(row.mark.tone)),
                }}
              />
              <FlexWidget style={{ flex: 1 }}>
                <TextWidget
                  text={row.detail || row.heading}
                  maxLines={1}
                  truncate="END"
                  style={{
                    color: color(stale ? c.dim : c.text),
                    fontFamily: BOLD,
                    fontSize: 12,
                  }}
                />
              </FlexWidget>
              {!narrow && (
                <TextWidget
                  text={row.heading.slice(0, 12)}
                  maxLines={1}
                  truncate="END"
                  style={{
                    fontFamily: REGULAR,
                    fontSize: 11,
                    marginLeft: 8,
                    color: color(c.muted),
                  }}
                />
              )}
            </FlexWidget>
          ))}
        </FlexWidget>
      ) : (
        <Message state={state} />
      )}
    </FlexWidget>
  );
}
