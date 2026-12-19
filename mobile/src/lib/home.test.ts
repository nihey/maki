import { describe, expect, it } from 'vitest';
import { snapshotOf, type WidgetSession } from './widget';
import { focusRows, iosEntry, alertChange, widgetKinds } from './home';
import config from '../../app.json';

const session: WidgetSession = {
  workspaces: [{ id: 'w', label: 'Orbit' }],
  agents: ['idle', 'done', 'blocked', 'working', 'working'].map(
    (status, i) => ({
      paneId: 'opaque-' + i,
      workspaceId: 'w',
      name: 'private alias',
      kind: 'Codex',
      title: 'private command',
      status,
    }),
  ),
};
const snapshot = snapshotOf(session, 1234);
const machine = { id: 'private machine id', name: 'Desk' };

describe('home screen', () => {
  it('registers the same three providers on both phones', () => {
    const names = (key: string) =>
      (
        config.expo.plugins.find((p) => p[0] === key) as [
          string,
          { widgets: { name: string }[] },
        ]
      )[1].widgets.map((w) => w.name);
    expect(names('react-native-android-widget')).toEqual(widgetKinds);
    expect(names('expo-widgets')).toEqual(widgetKinds);
    expect(config.expo.android.permissions).toContain(
      'android.permission.POST_NOTIFICATIONS',
    );
  });
  it('matches Projects by sorting input ahead of review and keeping active agents separate', () => {
    expect(focusRows(snapshot, 'AgentInbox').map((r) => r.paneId)).toEqual([
      'opaque-2',
      'opaque-1',
    ]);
    expect(focusRows(snapshot, 'AgentRunning').map((r) => r.paneId)).toEqual([
      'opaque-3',
      'opaque-4',
    ]);
    expect(focusRows(snapshot, 'AgentStatus')).toHaveLength(5);
  });
  it('shares bounded, descriptive data with the iOS extension without raw agent details', () => {
    const data = iosEntry('AgentInbox', machine, snapshot);
    expect(data.rows.map((r) => r.label)).toEqual(['Input', 'Review']);
    expect(data.rows[0].project).toBe('Orbit');
    expect(JSON.stringify(data)).not.toMatch(/private|opaque|command/);
    const many = snapshotOf(
      {
        ...session,
        workspaces: [{ id: 'w', label: '/private/path' }],
        agents: Array(20).fill(session.agents[3]),
      },
      0,
    );
    const running = iosEntry('AgentRunning', machine, many);
    expect(running.rows.length).toBeLessThanOrEqual(8);
    expect(running.total).toBe(20);
    expect(JSON.stringify(running)).not.toContain('/private/path');
  });
  it('never passes cached rows to iOS as current when unavailable or unpaired', () => {
    expect(iosEntry('AgentInbox', machine).notice).toMatch(/offline/i);
    expect(iosEntry('AgentRunning').notice).toMatch(/pair/i);
    expect(iosEntry('AgentStatus').rows).toEqual([]);
  });
});
describe('local alerts', () => {
  it('starts silently and only alerts once per newly blocked pane, including after recovery', () => {
    const a = alertChange(null, 'A', ['p1']);
    expect(a.count).toBe(0);
    const b = alertChange(a.next, 'A', ['p1', 'p2', 'p2']);
    expect(b.count).toBe(1);
    expect(alertChange(b.next, 'A', ['p2', 'p1']).count).toBe(0);
    const c = alertChange(b.next, 'A', []);
    expect(alertChange(c.next, 'A', ['p2', 'p1']).count).toBe(2);
    expect(alertChange(c.next, 'B', ['p1']).count).toBe(0);
  });
});
