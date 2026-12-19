import * as Store from 'expo-secure-store';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { alertChange, type AlertBaseline } from './home';
import type { Snapshot } from './widget';

const key = 'maki.input-alerts.v1';
const channel = 'agent-input';
export type PermissionState = 'enabled' | 'off' | 'settings';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// A foreground read and an Android widget task can finish together. Observe
// the transition once, and serialize it with turning alerts off.
let queue = Promise.resolve();
function serial<T>(action: () => Promise<T>) {
  const result = queue.then(action);
  queue = result.then(
    () => {},
    () => {},
  );
  return result;
}
let enabled: boolean | undefined;
let lastSaved: string | null = null;
async function optedIn() {
  return (enabled ??= (await Store.getItemAsync(key)) !== null);
}
async function allowed() {
  const p = await Notifications.getPermissionsAsync();
  if (!p.granted) return p.canAskAgain ? 'off' : 'settings';
  if (
    Platform.OS === 'android' &&
    (await Notifications.getNotificationChannelAsync(channel))?.importance ===
      Notifications.AndroidImportance.NONE
  )
    return 'settings';
  return 'enabled';
}
export function alertStatus() {
  return serial(async (): Promise<PermissionState> => {
    const state = await allowed();
    return state === 'enabled' && !(await optedIn()) ? 'off' : state;
  });
}
export function changeAlerts(on: boolean) {
  return serial(async (): Promise<PermissionState> => {
    if (!on) {
      await Store.deleteItemAsync(key);
      enabled = false;
      lastSaved = null;
      return 'off';
    }
    if (Platform.OS === 'android')
      await Notifications.setNotificationChannelAsync(channel, {
        name: 'Agents needing input',
        importance: Notifications.AndroidImportance.HIGH,
        lockscreenVisibility:
          Notifications.AndroidNotificationVisibility.PRIVATE,
      });
    const permissions = await Notifications.getPermissionsAsync();
    if (!permissions.granted && permissions.canAskAgain)
      await Notifications.requestPermissionsAsync({
        ios: { allowAlert: true, allowSound: true, allowBadge: false },
      });
    const state = await allowed();
    if (state === 'enabled') {
      await Store.setItemAsync(key, 'null');
      enabled = true;
      lastSaved = null;
    }
    return state;
  });
}
export function resetAlerts() {
  void serial(async () => {
    lastSaved = null;
    if (await optedIn()) await Store.setItemAsync(key, 'null');
  }).catch(() => {});
}
export function observeAlerts(
  machine: string,
  snapshot: Snapshot,
  active: () => Promise<boolean>,
) {
  void serial(async () => {
    if (!(await optedIn())) return;
    const previous = lastSaved ?? (await Store.getItemAsync(key));
    if (!previous) return;
    const { count, next } = alertChange(
      JSON.parse(previous) as AlertBaseline | null,
      machine,
      snapshot.rows
        .filter((row) => row.mark.tone === 'red')
        .map((row) => row.paneId),
    );
    const encoded = JSON.stringify(next);
    if (previous === encoded || !(await active())) return;
    await Store.setItemAsync(key, encoded);
    lastSaved = encoded;
    if (!count || (await allowed()) !== 'enabled' || !(await active())) return;
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Maki',
        body:
          count === 1
            ? 'An agent needs your input.'
            : count + ' agents need your input.',
        sound: 'default',
      },
      trigger: Platform.OS === 'android' ? { channelId: channel } : null,
    });
  }).catch(() => {
    /* A notification failure must never block the home poll. */
  });
}
