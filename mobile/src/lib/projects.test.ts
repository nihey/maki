import { describe, expect, it } from 'vitest';
import {
  buildGroups,
  filterGroups,
  destination,
  balanceText,
  type Host,
} from './projects';
import { listedProjects } from './sessions';

function host(name: string, status: string): Host {
  const pane = {
    id: 'p',
    tabId: 't',
    workspaceId: 'w',
    label: null,
    kind: 'codex',
    title: 'Write docs',
    status,
    cwd: '/work/demo',
  };
  return {
    id: name,
    name,
    offline: false,
    data: {
      protocol: 1,
      version: 'fixture',
      tabs: [],
      workspaces: [{ id: 'w', label: 'web', status }],
      agents: [
        { ...pane, paneId: 'p', name: 'editor', interactiveReady: null },
      ],
      panes: [pane],
      projects: {
        pinned: ['Empty'],
        rows: [
          {
            paneId: 'p',
            identity: name + '-term',
            project: 'Demo',
            base: 'web',
            suggestion: null,
          },
        ],
      },
    },
  };
}
describe('project view', () => {
  it('keeps repeated pane IDs distinct across hosts and merges agent and pane rows on one host', () => {
    const groups = buildGroups([
      host('Desk', 'working'),
      host('Studio', 'done'),
      host('Laptop', 'blocked'),
      host('Office', 'idle'),
    ]);
    expect(groups.map((g) => g.name)).toEqual(['Demo', 'Empty']);
    expect(groups[0].tasks.map((t) => t.host.id)).toEqual([
      'Laptop',
      'Studio',
      'Desk',
      'Office',
    ]);
    expect(destination(groups[0].tasks[1])).toEqual({
      machineId: 'Studio',
      sourceFolder: '/work/demo',
      workspaceId: 'w',
      origin: { project: 'Demo', paneId: 'p', identity: 'Studio-term' },
    });
    expect(filterGroups(groups, 'needs', '')[0]).toMatchObject({
      total: 4,
      tasks: [{ status: 'blocked' }, { status: 'done' }],
    });
    expect(
      filterGroups(groups, 'running', 'dEsK')[0].tasks.map((t) => t.id),
    ).toEqual(['p']);
    expect(filterGroups(groups, 'all', 'empty')[0].total).toBe(0);
    expect(filterGroups(groups, 'needs', 'office')).toEqual([]);
  });
  it('retains offline tasks only for reference, and counts shells once', () => {
    const desk = host('Desk', 'working');
    desk.offline = true;
    const shell = host('Studio', 'idle');
    shell.data!.agents = [];
    const groups = buildGroups([desk, shell]);
    expect(groups[0].tasks.map((t) => t.status)).toEqual(['shell', 'working']);
    expect(destination(groups[0].tasks[1])).toBeUndefined();
    expect(filterGroups(groups, 'running', '')).toEqual([]);
    expect(filterGroups(groups, 'needs', '')).toEqual([]);
    expect(filterGroups(groups, 'all', '/work').at(0)?.tasks).toHaveLength(2);
  });
  it('uses workspace names and the original start flow with an older bridge', () => {
    const old = host('Desk', 'idle');
    delete old.data!.projects;
    const [group] = buildGroups([old]);
    expect(group.name).toBe('web');
    expect(destination(group.tasks[0])?.origin).toBeUndefined();
    const home = { id: 'w', label: 'phone', cwd: '/home/example' };
    expect(listedProjects([home])).toEqual([]);
    expect(listedProjects([home], 'w')).toEqual([home]);
  });
  it('keeps a missing balance distinct from an exhausted window', () => {
    expect([0, 0.3, 10.9, 100, null, NaN, 101, -1].map(balanceText)).toEqual([
      '0%',
      '<1%',
      '11%',
      '100%',
      '—',
      '—',
      '—',
      '—',
    ]);
  });
});
