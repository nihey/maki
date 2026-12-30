import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from 'expo-router';
import { useSession } from '@/lib/session-context';
import type { Host } from '@/lib/projects';
import { readProjects } from '@/lib/read-session';

// One timer and one in-flight request per additional bridge. The home poll
// remains the sole owner of the active machine and the Android widget.
export function useFleet(active: Host, enabled: boolean, revision: number) {
  const { machines, clientFor } = useSession();
  const focused = useIsFocused();
  const [last, setLast] = useState<Record<string, Host>>({});
  const ids = JSON.stringify(machines.map((m) => [m.id, m.name]));
  useEffect(() => {
    if (!enabled || !focused) {
      setLast({});
      return;
    }
    let closed = false;
    const stops: (() => void)[] = [];
    for (const [id, name] of JSON.parse(ids) as [string, string][]) {
      if (id === active.id) continue;
      const client = clientFor(id, 10000);
      if (!client) continue;
      let timer: ReturnType<typeof setTimeout> | undefined;
      let failures = 0,
        busy = false;
      const poll = async () => {
        if (closed || busy || AppState.currentState !== 'active') return;
        busy = true;
        try {
          const data = await readProjects(client, 10000);
          if (!closed)
            setLast((old) => ({
              ...old,
              [id]: { id, name, data, offline: false },
            }));
          failures = 0;
        } catch {
          if (!closed)
            setLast((old) => ({
              ...old,
              [id]: { id, name, data: old[id]?.data, offline: true },
            }));
          failures++;
        } finally {
          busy = false;
          if (!closed && AppState.currentState === 'active')
            timer = setTimeout(poll, Math.min(30000, 4000 * 2 ** failures));
        }
      };
      void poll();
      const listener = AppState.addEventListener('change', (state) => {
        clearTimeout(timer);
        if (state === 'active') void poll();
      });
      stops.push(() => {
        clearTimeout(timer);
        listener.remove();
        client.stop();
      });
    }
    return () => {
      closed = true;
      stops.forEach((stop) => stop());
    };
  }, [active.id, enabled, focused, ids, clientFor, revision]);
  return [
    active,
    ...(enabled
      ? machines
          .filter((m) => m.id !== active.id)
          .map((m) => last[m.id] ?? { id: m.id, name: m.name, offline: false })
      : []),
  ];
}
