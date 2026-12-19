import { useCallback, useEffect } from 'react';
import { PROJECT_SESSION, SESSION, type createClient } from '@/lib/graphql';
import { useSession } from '@/lib/session-context';
import type { Session } from '@/lib/types';
import { syncAgentWidget, widgetUnavailable } from '@/widget/update';
import { usePoll } from './usePoll';

import { isOutdated } from '@/lib/sessions';
type Client = ReturnType<typeof createClient>;
const legacy = new WeakSet<Client>();
export async function readProjects(client: Client): Promise<Session> {
  if (!legacy.has(client)) {
    try {
      const result = await client.query<{ session: Session }>({
        query: PROJECT_SESSION,
      });
      if (result.data) return result.data.session;
      throw new Error('No session returned.');
    } catch (error) {
      if (!isOutdated(error)) throw error;
      legacy.add(client);
    }
  }
  const result = await client.query<{ session: Session }>({ query: SESSION });
  if (!result.data) throw new Error('No session returned.');
  return result.data.session;
}
export function useSnapshot() {
  const { client, activeMachine, demo } = useSession();
  // Primitives: the summary object is new on every render.
  const machineId = activeMachine?.id;
  const machineName = activeMachine?.name;
  const load = useCallback(async () => {
    if (!client) throw new Error('Connect to Herdr first.');
    return readProjects(client);
  }, [client]);
  const poll = usePoll(load, 3000);
  // Only publish results accepted by the active poll. A late response from
  // another machine or a demo must not change real widgets or notifications.
  useEffect(() => {
    if (demo || !machineId || !machineName) return;
    const machine = { id: machineId, name: machineName };
    if (poll.error) widgetUnavailable(machine);
    else if (poll.data) syncAgentWidget(machine, poll.data);
  }, [demo, machineId, machineName, poll.data, poll.error]);
  return poll;
}
