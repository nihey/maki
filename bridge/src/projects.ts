import { createHash, randomUUID } from 'node:crypto';
import {
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import {
  dirname,
  isAbsolute,
  basename,
  resolve as resolvePath,
} from 'node:path';
import { homedir } from 'node:os';
import { stripVTControlCharacters } from 'node:util';
import { pathToFileURL } from 'node:url';
import { GraphQLError } from 'graphql';
import {
  badInput,
  nonEmpty,
  type RecordValue,
  type Snapshot,
} from './actions.js';

type Assignment = { tab: string; project: string; terminals: string[] };
type Rule = { name: string; labels?: string[]; prefixes?: string[] };
type Config = { projects?: Rule[]; assignmentsFile?: string };
export type Origin = {
  project: string;
  paneId?: string | null;
  identity?: string | null;
};
export type ProjectStore = ReturnType<typeof projectStore>;

function read(file: string, fallback: unknown) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return fallback;
    throw e;
  }
}
function save(file: string, value: unknown) {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const tmp = file + '.' + randomUUID();
  try {
    writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n', {
      flag: 'wx',
      mode: 0o600,
    });
    renameSync(tmp, file);
  } finally {
    rmSync(tmp, { force: true });
  }
}
function label(value: string) {
  if (
    typeof value !== 'string' ||
    !value.trim() ||
    value.replace(/\s+/gu, ' ').trim() !== value ||
    value.length > 80 ||
    /[\p{Cc}\p{Cf}]/u.test(value)
  )
    badInput('Choose a group name of 1–80 characters.');
  return value;
}
const key = (s: string) => s.toLowerCase();
const digest = (s: string) => createHash('sha256').update(s).digest('hex');
function identity(p: RecordValue) {
  return nonEmpty(p.terminal_id)
    ? digest(JSON.stringify([p.tab_id, p.pane_id, p.terminal_id]))
    : null;
}
const changed = () =>
  badInput('This tab or group changed. Refresh Projects before trying again.');

// Only the operator may choose a local adapter. Never accept a module
// path from a client or import executable code from a project checkout.
export async function loadProjects(
  root: string,
  socket: string,
  source?: string,
) {
  if (!source) return projectStore(root, socket);
  if (!isAbsolute(source))
    throw new Error('Use an absolute project configuration path.');
  if (source.endsWith('.json'))
    return projectStore(root, socket, JSON.parse(readFileSync(source, 'utf8')));
  const { matchProject, projectNames, tabFile } = await import(
    pathToFileURL(source).href
  );
  if (
    typeof matchProject !== 'function' ||
    !Array.isArray(projectNames) ||
    typeof tabFile !== 'string'
  )
    throw new Error('Invalid project adapter.');
  return projectStore(
    root,
    socket,
    {
      projects: projectNames.map((name) => ({ name })),
      assignmentsFile: tabFile,
    },
    matchProject,
  );
}

export function projectStore(
  root: string,
  socket: string,
  config: Config = {},
  adapter?: (text: string) => string | undefined,
) {
  const rules = config.projects ?? [];
  if (!Array.isArray(rules) || rules.length > 200)
    throw new Error('Invalid project rules.');
  for (const rule of rules) {
    label(rule.name);
    for (const list of [rule.labels, rule.prefixes])
      if (
        list !== undefined &&
        (!Array.isArray(list) ||
          list.some((x) => typeof x !== 'string' || !x.trim()))
      )
        throw new Error('Invalid project rule.');
  }
  const prefix = root + '/groups-' + digest(socket).slice(0, 24);
  const file = config.assignmentsFile ?? prefix + '.json';
  if (!isAbsolute(file)) throw new Error('Use an absolute assignments file.');
  const pins = prefix + '-headings.json';
  const match = (text: string) =>
    adapter?.(text) ??
    rules.find(
      (r) =>
        key(r.name) === key(text) ||
        r.labels?.some((l) => key(l) === key(text)) ||
        r.prefixes?.some((prefix) => key(text).startsWith(key(prefix))),
    )?.name;
  function settings() {
    const prefs = read(pins, { pinned: [], hidden: [] }) as {
      pinned: string[];
      hidden: string[];
    };
    if (
      ![prefs.pinned, prefs.hidden].every(
        (a) => Array.isArray(a) && a.every((s) => typeof s === 'string'),
      )
    )
      throw new Error('Invalid headings.');
    return prefs;
  }
  function index(snapshot: Snapshot) {
    const panes = snapshot.panes ?? [];
    const workspaces = new Map(
      snapshot.workspaces?.map((w) => [
        w.workspace_id,
        stripVTControlCharacters(nonEmpty(w.label) ?? '')
          .replace(/[\p{Cc}\p{Cf}]/gu, ' ')
          .replace(/\s+/gu, ' ')
          .trim() || 'Unlabelled',
      ]),
    );
    const stored = read(file, []) as Assignment[];
    if (
      !Array.isArray(stored) ||
      !stored.every(
        (a) =>
          typeof a.tab === 'string' &&
          typeof a.project === 'string' &&
          Array.isArray(a.terminals) &&
          a.terminals.every((t) => typeof t === 'string'),
      )
    )
      throw new Error('Invalid assignments.');
    const active = stored.filter((a) =>
      panes.some(
        (p) =>
          p.tab_id === a.tab &&
          a.terminals.includes(String(p.terminal_id ?? '')),
      ),
    );
    const prefs = settings();
    const labels = new Set([
      ...rules.map((r) => r.name),
      ...prefs.pinned,
      ...active.map((a) => a.project),
      ...workspaces.values(),
    ]);
    function suggest(p: RecordValue) {
      const cwd = nonEmpty(p.cwd) ?? nonEmpty(p.foreground_cwd);
      if (!cwd || !isAbsolute(cwd)) return;
      for (
        let d = resolvePath(cwd);
        dirname(d) !== d && d !== homedir();
        d = dirname(d)
      ) {
        const name =
          match(basename(d)) ??
          [...labels].find((n) => key(n) === key(basename(d)));
        if (name) return name;
      }
    }
    const proposals = new Map<unknown, Set<string | undefined>>();
    for (const p of panes) {
      const matches = proposals.get(p.tab_id) ?? new Set<string | undefined>();
      matches.add(suggest(p));
      proposals.set(p.tab_id, matches);
    }
    const rows = panes.map((p) => {
      const workspace = workspaces.get(p.workspace_id) ?? 'Unlabelled';
      const base = match(workspace) ?? workspace;
      const override = active.find((a) => a.tab === p.tab_id)?.project;
      const candidates = proposals.get(p.tab_id)!;
      return {
        paneId: p.pane_id,
        identity: identity(p),
        project: override ?? base,
        base,
        suggestion: candidates.size === 1 ? ([...candidates][0] ?? null) : null,
      };
    });
    const pinned = [
      ...new Set([...rules.map((r) => r.name), ...prefs.pinned]),
    ].filter((n) => !prefs.hidden.includes(n));
    return { rows, pinned, active };
  }
  function pin(snapshot: Snapshot, project: string, remove: boolean) {
    label(project);
    const { rows, pinned } = index(snapshot);
    const prefs = settings();
    if (
      remove &&
      (!pinned.includes(project) || rows.some((r) => r.project === project))
    )
      badInput('Only an empty pinned group can be removed.');
    if (!remove && !pinned.includes(project) && pinned.length >= 200)
      badInput('Too many pinned groups.');
    prefs.pinned = prefs.pinned.filter((n) => n !== project);
    prefs.hidden = prefs.hidden.filter((n) => n !== project);
    if (remove) {
      if (rules.some((r) => r.name === project)) prefs.hidden.push(project);
    } else prefs.pinned.push(project);
    save(pins, prefs);
  }
  function assign(
    snapshot: Snapshot,
    paneId: string,
    expected: string,
    project: string | null,
  ) {
    const pane = snapshot.panes?.find((p) => p.pane_id === paneId);
    if (
      !pane ||
      !expected ||
      identity(pane) !== expected ||
      !nonEmpty(pane.tab_id)
    )
      return changed();
    const { active } = index(snapshot);
    const next = active.filter((r) => r.tab !== pane.tab_id);
    if (project !== null) {
      const terminals = (snapshot.panes ?? [])
        .filter((p) => p.tab_id === pane.tab_id)
        .map((p) => nonEmpty(p.terminal_id));
      if (terminals.some((t) => !t)) return changed();
      next.push({
        tab: String(pane.tab_id),
        terminals: terminals as string[],
        project: label(project),
      });
    }
    save(file, next);
  }
  function resolve(
    snapshot: Snapshot,
    origin: Origin,
    workspaceId: string | null,
  ) {
    label(origin.project);
    const { rows, pinned } = index(snapshot);
    if (
      !origin.paneId &&
      !origin.identity &&
      pinned.includes(origin.project) &&
      !rows.some((r) => r.project === origin.project)
    )
      return null;
    const pane = snapshot.panes?.find((p) => p.pane_id === origin.paneId);
    if (
      !pane ||
      !origin.identity ||
      identity(pane) !== origin.identity ||
      pane.workspace_id !== workspaceId ||
      !rows.some(
        (r) => r.paneId === origin.paneId && r.project === origin.project,
      )
    )
      return changed();
    return nonEmpty(pane.cwd) ?? nonEmpty(pane.foreground_cwd);
  }
  async function inherit(
    snapshot: () => Promise<Snapshot>,
    origin: Origin,
    paneId: string,
    tabId: string,
    terminalId: unknown,
  ) {
    try {
      const fresh = await snapshot();
      const pane = fresh.panes?.find(
        (p) =>
          p.pane_id === paneId &&
          p.tab_id === tabId &&
          p.terminal_id === terminalId,
      );
      const row = index(fresh).rows.find((r) => r.paneId === paneId);
      if (!pane || !row?.identity) throw new Error();
      if (row.project !== origin.project)
        assign(fresh, paneId, row.identity, origin.project);
    } catch {
      throw new GraphQLError(
        'The tab opened but its group could not be verified. Check Projects before retrying.',
        { extensions: { code: 'GROUP_UNCERTAIN', paneId, tabId } },
      );
    }
  }
  return { index, pin, assign, resolve, inherit };
}
