import { ApolloClient, ApolloLink, InMemoryCache } from '@apollo/client';
import { keyPreview } from './terminal-keys';
import { Observable } from 'rxjs';
import type { Machine } from './machines';
import type { HermesMessage, Session } from './types';
import type { ProjectIndex } from './projects';

const home = '/work';
const fixtures = [
  ['Orbit', 'Claude', 'Choose a database', 'blocked'],
  ['Orbit', 'Agy', 'Review onboarding', 'done'],
  ['Orbit', 'Codex', 'Compile release', 'working'],
  ['Notes', 'Codex', 'Run checks', 'working'],
  ['Notes', 'Agy', 'Update README', 'idle'],
  ['Notes', 'Claude', 'Check spelling', 'idle'],
  ['Notes', 'Codex', 'Write changelog', 'idle'],
];
const second = [
  ['Orbit', 'Codex', 'Test offline mode', 'working'],
  ['Comet', 'Claude', 'Review the patch', 'blocked'],
];

type Variables = Record<string, unknown>;
function simulate(tasks: string[][]) {
  const projects: ProjectIndex = { pinned: [], rows: [] };
  const session: Session = {
    version: '0.10.0',
    protocol: 22,
    computerStats:
      tasks === fixtures
        ? {
            load1: 2.48,
            memoryAvailableBytes: 12 * 1024 ** 3,
            swapFreeBytes: 5.5 * 1024 ** 3,
            swapTotalBytes: 8 * 1024 ** 3,
            load5: 1.86,
            load15: 1.27,
            logicalCpus: 8,
            memoryStallPercent: 0.32,
            memoryPressureLevel: null,
          }
        : {
            load1: 3.91,
            memoryAvailableBytes: null,
            swapFreeBytes: 768 * 1024 ** 2,
            swapTotalBytes: 2 * 1024 ** 3,
            load5: 4.15,
            load15: 3.16,
            logicalCpus: 12,
            memoryStallPercent: null,
            memoryPressureLevel: 'NORMAL',
          },
    projects,
    workspaces: [],
    tabs: [],
    panes: [],
    agents: [],
  };
  const output = new Map<string, string>();
  let messages: HermesMessage[] = [];
  function start(
    workspaceId: string,
    kind: string | null,
    title: string,
    status: string,
    project = workspaceId,
    cwd = home + '/' + workspaceId,
  ) {
    const paneId = 'p' + session.panes.length;
    const tabId = 't' + session.tabs.length;
    const info = { workspaceId, tabId, title, status, cwd, kind };
    if (!session.workspaces.some((w) => w.id === workspaceId))
      session.workspaces.push({ id: workspaceId, label: workspaceId, status });
    session.tabs.push({ id: tabId, workspaceId, label: title });
    session.panes.push({ ...info, id: paneId, label: workspaceId });
    if (kind)
      session.agents.push({
        ...info,
        paneId,
        interactiveReady: true,
        name: null,
      });
    projects.rows.push({
      paneId,
      identity: 'demo-' + paneId,
      project,
      base: workspaceId,
      suggestion: null,
    });
    output.set(
      paneId,
      [
        'Offline demo · ' + workspaceId,
        title,
        status === 'blocked'
          ? 'Ready for your input. Type a reply to try it.'
          : status === 'working'
            ? 'Running checks…'
            : 'Ready.',
      ].join('\n'),
    );
    return { paneId, tabId, workspaceId, ready: true, kind, name: title };
  }
  for (const [workspace, kind, title, status] of tasks)
    start(workspace, kind, title, status);
  return (name: string | undefined, v: Variables) => {
    const paneId = String(v.paneId ?? v.target);
    const ok = { ok: true };
    switch (name) {
      case 'Session':
      case 'ProjectStats':
      case 'ProjectHeadroom':
      case 'WidgetHeadroom':
      case 'WidgetStats':
      case 'ProjectSession':
      case 'WidgetAgents':
        return { session };
      case 'NewSessionOptions':
        return {
          agentKinds: ['Claude', 'Codex', 'Agy'],
          session: {
            workspaces: session.workspaces.map((w) => ({
              ...w,
              cwd: home + '/' + w.id,
            })),
          },
        };
      case 'Output':
        return {
          output: {
            text: output.get(paneId) ?? '',
            fetchedAt: new Date().toISOString(),
          },
        };
      case 'Balances':
        return {
          balances: ['Codex', 'Claude', 'Agy'].map((provider, i) => ({
            provider,
            fiveHour: [86, 42, 71][i],
            weekly: [40, 81, 50][i],
            status: null,
          })),
        };
      case 'DiscoverMachines':
        return { discoveredMachines: [] };
      case 'HomeFolder':
        return { homeFolder: home };
      case 'Folders': {
        const path = String(v.path || home);
        return {
          folders: {
            path,
            parent: path === home ? null : home,
            truncated: false,
            folders:
              path === home
                ? ['Orbit', 'Notes', 'Sandbox'].map((name) => ({
                    name,
                    path: home + '/' + name,
                  }))
                : [],
          },
        };
      }
      case 'AssignProject': {
        const tag = projects.rows.find(
          (row) => row.paneId === paneId && row.identity === v.identity,
        );
        if (!tag) throw Error('Unknown demo session');
        tag.project = String(v.project || tag.base);
        return { assignProject: ok };
      }
      case 'PinProject': {
        const group = String(v.project);
        projects.pinned = projects.pinned.filter((p) => p !== group);
        if (!v.remove) projects.pinned.push(group);
        return { pinProject: ok };
      }
      case 'Prompt':
      case 'SendText':
      case 'Keys': {
        const line = Array.isArray(v.keys)
          ? v.keys.join(' ')
          : keyPreview(String(v.text));
        output.set(
          paneId,
          (
            (output.get(paneId) ?? '') +
            '\n> ' +
            line +
            '\nSimulated locally. No command was run.'
          ).slice(-12000),
        );
        return {
          [name === 'Keys'
            ? 'sendKeys'
            : name === 'SendText'
              ? 'sendText'
              : 'prompt']: ok,
        };
      }
      case 'AttachImage':
        return { attachImage: '/demo/preview.png' };
      case 'StartAgent': {
        const pane = session.panes.find((p) => p.id === paneId);
        if (!pane) throw Error('Unknown demo terminal');
        pane.kind = String(v.kind);
        session.agents.push({
          ...pane,
          paneId,
          interactiveReady: true,
          name: String(v.name),
        });
        return { startAgent: ok };
      }
      case 'GroupTerminal':
      case 'StartTerminal':
      case 'StartFolderTerminal':
      case 'GroupAgent':
      case 'StartSession':
      case 'StartHomeSession':
      case 'StartFolderSession': {
        const workspace = String(
          v.workspaceId ||
            String(v.folder || 'Home')
              .split('/')
              .pop() ||
            'Home',
        );
        const origin = v.origin as { project: string } | undefined;
        const result = start(
          workspace,
          v.kind ? String(v.kind) : null,
          String(v.name || 'Terminal'),
          'idle',
          origin?.project,
          v.folder ? String(v.folder) : v.workspaceId ? undefined : home,
        );
        return v.kind ? { startSession: result } : { startTerminal: result };
      }
      case 'HermesSummary':
      case 'Hermes':
        return {
          hermes: {
            status: 'READY',
            working: false,
            model: 'Offline demo',
            modelNote: null,
            reason: null,
            messages,
          },
        };
      case 'HermesSend': {
        const now = new Date().toISOString();
        const id = String(messages.length);
        messages.push(
          {
            id,
            role: 'USER',
            text: String(v.text),
            stopped: false,
            at: now,
            chips: [],
          },
          {
            id: id + 'r',
            role: 'HERMES',
            text:
              'Offline demo · ' +
              session.agents.filter((a) => a.status === 'working').length +
              ' agents working on this machine. No message was sent to an AI service.',
            stopped: false,
            at: now,
            chips: [],
          },
        );
        messages = messages.slice(-100);
        return { hermesSend: ok };
      }
      case 'HermesNew':
        messages = [];
        return { hermesNew: ok };
      case 'HermesStop':
        return { hermesStop: ok };
      case 'StartHerdr':
        return { startHerdr: { started: false } };
      default:
        throw Error('Unavailable in offline demo');
    }
  };
}

/** Each visit has isolated in-memory machines. No HTTP fallback or stored credentials. */
export function createDemo() {
  const machines: Machine[] = ['Studio', 'Desk'].map((name) => ({
    name,
    id: 'demo-' + name,
    url: 'https://' + name.toLowerCase() + '.invalid',
    token: '',
  }));
  const hosts = new Map(
    machines.map((m, i) => [m.id, simulate(i ? second : fixtures)]),
  );
  return {
    machines,
    clientFor(id: string) {
      const run = hosts.get(id);
      if (!run) return null;
      return new ApolloClient({
        cache: new InMemoryCache(),
        link: new ApolloLink(
          (op) =>
            new Observable((observer) => {
              // Snapshot each response so later actions cannot mutate Apollo results.
              const data = JSON.parse(
                JSON.stringify(run(op.operationName, op.variables)),
              );
              observer.next({ data });
              observer.complete();
            }),
        ),
        defaultOptions: {
          query: { fetchPolicy: 'no-cache' },
          watchQuery: { fetchPolicy: 'no-cache' },
        },
      });
    },
  };
}
