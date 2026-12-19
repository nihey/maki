import { describe, it, vi, expect } from 'vitest';
import { snapshotOf } from './widget';

const fake = vi.hoisted(() => ({
  stored: null as string | null,
  granted: false,
  canAsk: true,
  request: vi.fn(),
  channel: vi.fn(),
  schedule: vi.fn(),
}));
vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));
vi.mock('expo-secure-store', () => ({
  getItemAsync: async () => fake.stored,
  setItemAsync: async (_key: string, value: string) => {
    fake.stored = value;
  },
  deleteItemAsync: async () => {
    fake.stored = null;
  },
}));
vi.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 4, NONE: 0 },
  AndroidNotificationVisibility: { PRIVATE: 2 },
  setNotificationHandler: vi.fn(),
  getNotificationChannelAsync: async () => ({ importance: 4 }),
  setNotificationChannelAsync: fake.channel,
  getPermissionsAsync: async () => ({
    granted: fake.granted,
    canAskAgain: fake.canAsk,
  }),
  requestPermissionsAsync: fake.request,
  scheduleNotificationAsync: fake.schedule,
}));
import {
  changeAlerts,
  alertStatus,
  observeAlerts,
  resetAlerts,
} from './alerts';

function poll(waiting: boolean, active = true) {
  const snapshot = snapshotOf(
    {
      workspaces: [],
      agents: [
        {
          status: waiting ? 'blocked' : 'working',
          paneId: 'p1',
          workspaceId: 'w',
          name: 'Private',
          title: 'Secret',
          kind: 'Codex',
        },
      ],
    },
    123,
  );
  observeAlerts('A', snapshot, async () => active);
}

describe('agent notifications', () => {
  it('never prompts on read, respects denial and creates the Android channel before requesting', async () => {
    expect(await alertStatus()).toBe('off');
    expect(fake.request).not.toHaveBeenCalled();
    fake.request.mockImplementationOnce(() => {
      fake.canAsk = false;
    });
    expect(await changeAlerts(true)).toBe('settings');
    expect(fake.channel.mock.invocationCallOrder[0]).toBeLessThan(
      fake.request.mock.invocationCallOrder[0],
    );
    expect(fake.stored).toBeNull();
  });
  it('deduplicates simultaneous reads, checks the active machine and clears state on opt out', async () => {
    fake.granted = true;
    expect(await changeAlerts(true)).toBe('enabled');
    poll(false);
    poll(true, false);
    await alertStatus();
    expect(fake.schedule).not.toHaveBeenCalled();
    poll(true);
    poll(true);
    await alertStatus();
    expect(fake.schedule).toHaveBeenCalledTimes(1);
    expect(fake.stored).not.toMatch(/Private|Secret|Codex/);
    expect(fake.schedule).toHaveBeenCalledWith({
      content: {
        title: 'Maki',
        body: 'An agent needs your input.',
        sound: 'default',
      },
      trigger: { channelId: 'agent-input' },
    });
    resetAlerts();
    poll(true);
    await changeAlerts(false);
    poll(false);
    poll(true);
    expect(await alertStatus()).toBe('off');
    expect(fake.stored).toBeNull();
    expect(fake.schedule).toHaveBeenCalledTimes(1);
  });
});
