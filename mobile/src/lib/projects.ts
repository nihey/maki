import type { Agent, Pane, Session } from './types';
import { cleanTitle } from './sessions';

export type ProjectTag = {
  paneId: string;
  identity: string | null;
  project: string;
  base: string;
  suggestion: string | null;
};
export type ProjectIndex = { pinned: string[]; rows: ProjectTag[] };
export type Origin = { project: string; paneId?: string; identity?: string };
export type Destination = {
  machineId: string;
  workspaceId: string | null;
  origin?: Origin;
  sourceFolder?: string;
};
export type View = 'all' | 'needs' | 'running';
export type Host = {
  id: string;
  name: string;
  data?: Session;
  offline: boolean;
};
export type Task = {
  host: Host;
  id: string;
  workspaceId: string;
  workspace: string;
  title: string;
  status: string;
  agent?: Agent;
  pane?: Pane;
  tag?: ProjectTag;
};
export type Group = { name: string; tasks: Task[]; pins: Host[] };
const priority = ['blocked', 'done', 'working', 'idle', 'unknown', 'shell'];
const rank = (t: Task) =>
  t.host.offline
    ? 6
    : priority.indexOf(t.status) < 0
      ? 4
      : priority.indexOf(t.status);
export function visible(t: Task, view: View) {
  if (view === 'all') return true;
  return (
    !t.host.offline &&
    !!t.agent &&
    (view === 'needs'
      ? t.status === 'done' || t.status === 'blocked'
      : t.status === 'working')
  );
}
export function buildGroups(hosts: Host[]) {
  const groups = new Map<string, Group>();
  function group(name: string) {
    if (!groups.has(name)) groups.set(name, { name, tasks: [], pins: [] });
    return groups.get(name)!;
  }
  for (const host of hosts) {
    const data = host.data;
    if (!data) continue;
    const spaces = new Map(data.workspaces.map((w) => [w.id, w.label]));
    const tabs = new Map(data.tabs.map((t) => [t.id, t.label]));
    const tags = new Map(data.projects?.rows.map((r) => [r.paneId, r]));
    const agents = new Map(data.agents.map((a) => [a.paneId, a]));
    const panes = new Map(data.panes.map((p) => [p.id, p]));
    for (const name of data.projects?.pinned ?? []) group(name).pins.push(host);
    for (const id of new Set([...agents.keys(), ...panes.keys()])) {
      const pane = panes.get(id),
        agent = agents.get(id);
      const workspaceId = (agent ?? pane)!.workspaceId;
      const workspace = spaces.get(workspaceId) || workspaceId;
      const tag = tags.get(id);
      const label = tabs.get((agent ?? pane)!.tabId) ?? '';
      const tabName = /^\d+$/.test(label) ? '' : cleanTitle(label);
      const task = cleanTitle(agent?.title || pane?.title).replace(
        /^\[\s*!\s*\]\s*Action Required\s*\|\s*/i,
        '',
      );
      const suffix = ' | ' + workspace;
      const title =
        (!agent && tabName) ||
        (task.endsWith(suffix) ? task.slice(0, -suffix.length) : task) ||
        tabName ||
        agent?.name ||
        pane?.label ||
        workspace;
      group(tag?.project || workspace).tasks.push({
        host,
        id,
        workspaceId,
        workspace,
        tag,
        agent,
        pane,
        title,
        status: agent?.status ?? 'shell',
      });
    }
  }
  const sorted = [...groups.values()];
  for (const g of sorted) g.tasks.sort((a, b) => rank(a) - rank(b));
  return sorted.sort(
    (a, b) =>
      (a.tasks.length ? rank(a.tasks[0]) : 7) -
      (b.tasks.length ? rank(b.tasks[0]) : 7),
  );
}
export function filterGroups(groups: Group[], view: View, search: string) {
  const q = search.trim().toLowerCase();
  return groups.flatMap((g) => {
    const match = g.name.toLowerCase().includes(q);
    const tasks = g.tasks.filter(
      (t) =>
        visible(t, view) &&
        (match ||
          [
            t.workspace,
            t.host.name,
            t.title,
            t.agent?.name,
            t.agent?.kind,
            t.agent?.cwd,
            t.pane?.cwd,
          ]
            .join(' ')
            .toLowerCase()
            .includes(q)),
    );
    return tasks.length || (!g.tasks.length && view === 'all' && match)
      ? [{ ...g, tasks, total: g.tasks.length }]
      : [];
  });
}
export function destination(t: Task): Destination | undefined {
  if (t.host.offline) return;
  return {
    machineId: t.host.id,
    workspaceId: t.workspaceId,
    sourceFolder: t.tag?.identity
      ? (t.pane?.cwd ?? t.agent?.cwd ?? undefined)
      : undefined,
    origin: t.tag?.identity
      ? { project: t.tag.project, paneId: t.id, identity: t.tag.identity }
      : undefined,
  };
}
export function balanceText(n: number | null) {
  if (n == null || !Number.isFinite(n) || n < 0 || n > 100) return '—';
  return n > 0 && n < 1 ? '<1%' : Math.round(n) + '%';
}
