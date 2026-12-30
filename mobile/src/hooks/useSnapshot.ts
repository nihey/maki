import { useCallback, useEffect } from 'react';
import { readProjects } from '@/lib/read-session';
import { useSession } from '@/lib/session-context';
import { syncAgentWidget, widgetUnavailable } from '@/widget/update';
import { usePoll } from './usePoll';

export function useSnapshot() {
  const { client, activeMachine, demo } = useSession();
  // Primitives: the summary object is new on every render.
  const machineId = activeMachine?.id;
  const machineName = activeMachine?.name;
  const load = useCallback(async () => {
    if (!client) throw new Error('Connect to Herdr first.');
    return readProjects(client, 45000);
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
