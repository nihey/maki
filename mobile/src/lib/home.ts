import {
  clock,
  WIDGET_NAME,
  type Snapshot,
  type WidgetMachine,
} from './widget';

export const widgetKinds = [WIDGET_NAME, 'AgentInbox', 'AgentRunning'] as const;
export type WidgetKind = (typeof widgetKinds)[number];
export const titles = {
  AgentStatus: 'Maki agents',
  AgentInbox: 'Needs you',
  AgentRunning: 'Running',
};

export function focusRows(snapshot: Snapshot, kind: WidgetKind) {
  if (kind === 'AgentStatus') return snapshot.rows;
  // Match Projects. Completed work belongs in the review queue.
  return snapshot.rows.filter(({ mark }) =>
    kind === 'AgentRunning'
      ? mark.label === 'working'
      : mark.label === 'needs input' || mark.label === 'done',
  );
}

const name = (text: string, fallback: string) =>
  !text.trim() || /[\\/@:\p{Cc}]/u.test(text)
    ? fallback
    : text.trim().slice(0, 32);

// Only this small projection crosses the iOS App Group boundary. No URI,
// terminal title, agent alias, raw status, machine ID or pane ID.
export function iosEntry(
  kind: WidgetKind,
  machine?: WidgetMachine,
  snapshot?: Snapshot,
) {
  const rows = snapshot && machine ? focusRows(snapshot, kind) : [];
  return {
    kind,
    title: titles[kind],
    computer: machine && snapshot ? snapshot.computer : null,
    machine: machine ? name(machine.name, 'Computer') : 'Maki',
    notice: !machine ? 'Open Maki to pair' : !snapshot ? 'Offline' : '',
    time: snapshot ? clock(snapshot.at) : '',
    total: rows.length,
    counts: snapshot?.counts ?? { input: 0, working: 0, idle: 0 },
    rows: rows.slice(0, 8).map(({ project, kind, mark }) => ({
      project: name(project, 'Workspace'),
      agent: name(kind, 'Agent'),
      label:
        mark.tone === 'red'
          ? 'Input'
          : mark.tone === 'green'
            ? 'Review'
            : mark.tone === 'amber'
              ? 'Working'
              : 'Idle',
    })),
  };
}
export type HomeEntry = ReturnType<typeof iosEntry>;

export type AlertBaseline = { machine: string; waiting: string[] };
export function alertChange(
  last: AlertBaseline | null,
  machine: string,
  blocked: string[],
) {
  const before = new Set(last?.waiting);
  const waiting = [...new Set(blocked)].sort();
  return {
    count:
      last?.machine === machine
        ? waiting.filter((id) => !before.has(id)).length
        : 0,
    next: { machine, waiting },
  };
}
