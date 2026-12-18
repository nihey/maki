import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { ApolloProvider } from '@apollo/client/react';
import * as SecureStore from 'expo-secure-store';
import { createDemo } from './demo';
import { createClient } from './graphql';
import type { View } from './projects';
import type { Connection } from './connection';
import { pairMachine } from './pairing';
import {
  MachineStore,
  type MachineState,
  type MachineSummary,
} from './machines';
import { refreshAgentWidget } from '@/widget/update';

type Client = ReturnType<typeof createClient>;
// Navigation may replace Home on Android Back. Only the view choices
// survive that transition, never a search, task, terminal or connection.
type ProjectView = {
  fleet: boolean;
  filter: View;
  compact: boolean;
  limits: boolean;
  grouped: boolean;
};
const defaultView: ProjectView = {
  fleet: false,
  filter: 'all',
  compact: false,
  limits: false,
  grouped: true,
};
type Context = {
  demo: boolean;
  startDemo: () => void;
  leaveDemo: () => void;
  projectView: ProjectView;
  updateView: (patch: Partial<ProjectView>) => void;
  ready: boolean;
  busy: boolean;
  storageError: string | null;
  connection: Connection | null;
  client: Client | null;
  machines: MachineSummary[];
  activeMachine: MachineSummary | null;
  /** Verifies the bridge (cancelled by `signal`), then saves and activates it. */
  connect: (
    url: string,
    token: string,
    name?: string,
    signal?: AbortSignal,
  ) => Promise<void>;
  activate: (id: string) => Promise<void>;
  /**
   * A new client for a saved machine (null if it is not saved), for reading
   * or starting on a machine that is not the active one. The caller stops it.
   * Tokens never leave this context.
   */
  clientFor: (id: string, timeoutMs?: number) => Client | null;
  remove: (id: string) => Promise<void>;
  forget: () => Promise<void>;
  reload: () => Promise<void>;
};
const SessionContext = createContext<Context | null>(null);
const storageMessage =
  'Could not load saved machines from secure storage. Retry before changing your connections.';

export function SessionProvider({ children }: { children: ReactNode }) {
  const store = useMemo(() => new MachineStore(SecureStore), []);
  const [saved, setState] = useState<MachineState>({
    machines: [],
    activeId: null,
  });
  const [demo, setDemo] = useState<ReturnType<typeof createDemo> | null>(null);
  const [demoId, setDemoId] = useState<string | null>(null);
  const state = demo ? { machines: demo.machines, activeId: demoId } : saved;
  function leaveDemo() {
    setDemo(null);
    setDemoId(null);
    setView(defaultView);
  }
  const [projectView, setView] = useState(defaultView);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const writing = useRef(false);
  const active = state.machines.find((m) => m.id === state.activeId) ?? null;
  const client = useMemo(
    () =>
      active ? (demo ? demo.clientFor(active.id) : createClient(active)) : null,
    [active, demo],
  );
  // Stable while the saved machines are, so hooks can depend on it.
  const clientFor = useCallback(
    (id: string, timeoutMs?: number) => {
      if (demo) return demo.clientFor(id);
      const machine = state.machines.find((m) => m.id === id);
      return machine ? createClient(machine, timeoutMs) : null;
    },
    [state.machines, demo],
  );
  const currentClient = useRef(client);
  currentClient.current = client;
  useEffect(() => {
    let cancelled = false;
    void store
      .load()
      .then((loaded) => {
        if (!cancelled) {
          setState(loaded);
          setStorageError(null);
        }
      })
      .catch(() => {
        if (!cancelled) setStorageError(storageMessage);
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [store]);
  useEffect(
    () => () => {
      client?.stop();
    },
    [client],
  );
  // Redraw the home screen widget for a new active machine (or none). The
  // first load is left to the home screen's poll.
  const widgetMachine = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!ready || demo) return;
    if (
      widgetMachine.current !== undefined &&
      widgetMachine.current !== state.activeId
    )
      refreshAgentWidget();
    widgetMachine.current = state.activeId;
  }, [ready, state.activeId, demo]);

  async function change(operation: () => Promise<MachineState>) {
    if (demo) throw Error('Leave the offline demo to manage connections.');
    if (writing.current)
      throw new Error('A machine change is already in progress. Please wait.');
    writing.current = true;
    setBusy(true);
    try {
      const next = await operation();
      currentClient.current?.stop();
      setState(next);
      if (!next.machines.length) setView(defaultView);
      setStorageError(null);
    } finally {
      writing.current = false;
      setBusy(false);
    }
  }
  const summaries = state.machines.map(({ id, name, url }) => ({
    id,
    name,
    url,
  }));
  const value: Context = {
    demo: !!demo,
    leaveDemo,
    startDemo: () => {
      if (
        !ready ||
        storageError ||
        writing.current ||
        saved.machines.length ||
        demo
      )
        return;
      const trial = createDemo();
      setDemoId(trial.machines[0].id);
      setDemo(trial);
    },
    projectView,
    updateView: (patch) => setView((previous) => ({ ...previous, ...patch })),
    ready,
    busy,
    storageError,
    connection: active ? { url: active.url, token: active.token } : null,
    activeMachine: summaries.find((m) => m.id === state.activeId) ?? null,
    machines: summaries,
    client,
    connect: async (url, token, name, signal) =>
      change(() => pairMachine(store, { url, token, name }, signal)),
    activate: async (id) => {
      if (!demo) return change(() => store.activate(id));
      if (!demo.machines.some((m) => m.id === id))
        throw Error('Unknown demo machine');
      setDemoId(id);
    },
    clientFor,
    remove: (id) => change(() => store.remove(id)),
    forget: () =>
      change(() => (active ? store.remove(active.id) : store.load())),
    reload: () => change(() => store.load()),
  };
  return (
    <SessionContext.Provider value={value}>
      {client ? (
        <ApolloProvider client={client}>{children}</ApolloProvider>
      ) : (
        children
      )}
    </SessionContext.Provider>
  );
}
export function useSession() {
  const context = useContext(SessionContext);
  if (!context) throw new Error('SessionProvider is missing.');
  return context;
}
