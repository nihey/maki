import { useRef, useState } from 'react';
import { Pressable, Text, View, ScrollView } from 'react-native';
import {
  ChevronDown,
  ChevronRight,
  Ellipsis,
  Plus,
  Search,
  Layers,
  Monitor,
  CircleHelp,
  CheckCheck,
  LoaderCircle,
  Terminal,
  Circle,
  WifiOff,
  SlidersHorizontal,
} from 'lucide-react-native';
import { router } from 'expo-router';
import {
  Button,
  Field,
  IconButton,
  Notice,
  Sheet,
  s,
  c,
  tint,
  toneColor,
} from '@/components/ui';
import { useSession } from '@/lib/session-context';
import { useFleet } from '@/hooks/useFleet';
import { ASSIGN_PROJECT, PIN_PROJECT } from '@/lib/graphql';
import { errorMessage } from '@/lib/errors';
import { statusMark } from '@/lib/status';
import { openStarted } from '@/lib/start';
import { HOME, HOME_LABEL, shortPath } from '@/lib/sessions';
import type { Session } from '@/lib/types';
import {
  buildGroups,
  destination,
  filterGroups,
  visible,
  type Destination,
  type Host,
  type Task,
  type Group,
} from '@/lib/projects';
import { QuotaPanel } from './QuotaPanel';

type Menu =
  | { kind: 'assign'; task: Task }
  | { kind: 'add' }
  | { kind: 'remove'; name: string; host: Host }
  | { kind: 'launch'; group: Group };
const mini = { minHeight: 36, paddingHorizontal: 10, paddingVertical: 6 };
const choices = [
  ['all', 'All'],
  ['needs', 'Needs you'],
  ['running', 'Running'],
] as const;
export function Projects({
  data,
  offline,
  refresh,
  revision,
  launch,
}: {
  data?: Session;
  offline: boolean;
  refresh: () => void;
  revision: number;
  launch: (target: Destination) => void;
}) {
  const {
    activeMachine,
    machines,
    activate,
    clientFor,
    busy,
    projectView: { fleet, filter, limits, compact },
    updateView,
  } = useSession();
  const host: Host = {
    id: activeMachine!.id,
    name: activeMachine!.name,
    data,
    offline,
  };
  const hosts: Host[] = useFleet(host, fleet, revision);
  const groups = buildGroups(hosts);
  const tasks = groups.flatMap((g) => g.tasks);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [menu, setMenu] = useState<Menu | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const changing = useRef(false);
  const [folds, setFolds] = useState<Record<string, boolean>>({});
  const shown = filterGroups(groups, filter, query);
  const foldKey = (n: string) => filter + '/' + n;
  const closed = (n: string) => !query.trim() && !!folds[foldKey(n)];
  const expanded = shown.some((g) => g.tasks.length && !closed(g.name));
  const complete = hosts.every((h) => !!h.data && !h.offline);
  const reachable = hosts.filter((h) => h.data && !h.offline);
  function show(next: Menu | null) {
    if (changing.current) return;
    setError('');
    setName(next?.kind === 'assign' ? (next.task.tag?.project ?? '') : '');
    setMenu(next);
  }
  async function open(task: Task) {
    if (changing.current || task.host.offline || busy) return;
    changing.current = true;
    setError('');
    try {
      await openStarted(
        {
          machineId: task.host.id,
          activeId: host.id,
          paneId: task.id,
          raw: !task.agent,
        },
        { activate, navigate: (route) => router.push(route) },
      );
    } catch {
      setError('Could not switch machines. Refresh and try again.');
    } finally {
      changing.current = false;
    }
  }
  function begin(t: Task) {
    if (
      changing.current ||
      !tasks.some(
        (now) =>
          now.host.id === t.host.id &&
          now.id === t.id &&
          !now.host.offline &&
          now.tag?.identity === t.tag?.identity &&
          now.tag?.project === t.tag?.project,
      )
    )
      return setError('Task unavailable. Refresh first.');
    const dest = destination(t);
    if (!dest) return;
    if (t.workspace === HOME_LABEL && !dest.origin) dest.workspaceId = HOME;
    show(null);
    launch(dest);
  }
  async function save(project: string | null) {
    if (!menu || menu.kind === 'launch' || changing.current) return;
    const source =
      menu.kind === 'assign'
        ? menu.task.host
        : menu.kind === 'remove'
          ? menu.host
          : host;
    if (!hosts.some((h) => h.id === source.id && h.data && !h.offline))
      return setError('Machine unavailable. Refresh first.');
    if (
      menu.kind === 'remove' &&
      (!complete || groups.some((g) => g.name === menu.name && g.tasks.length))
    )
      return setError(
        'Refresh all machines and check that this group is empty.',
      );
    const client = clientFor(source.id);
    if (!client) return setError('Machine unavailable.');
    changing.current = true;
    setSaving(true);
    setError('');
    try {
      if (menu.kind === 'assign')
        await client.mutate({
          mutation: ASSIGN_PROJECT,
          variables: {
            paneId: menu.task.id,
            identity: menu.task.tag?.identity,
            project,
          },
        });
      else
        await client.mutate({
          mutation: PIN_PROJECT,
          variables: { project, remove: menu.kind === 'remove' },
        });
      setMenu(null);
      updateView({ filter: 'all' });
      setQuery('');
      refresh();
    } catch (reason) {
      setError(errorMessage(reason, true));
    } finally {
      changing.current = false;
      setSaving(false);
      client.stop();
    }
  }
  return (
    <View style={{ gap: 10 }}>
      <View style={[s.row, { gap: 6 }]}>
        {choices.map(([key, title]) => {
          const selected = filter === key;
          const n = tasks.filter((t) => visible(t, key)).length;
          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={title + ', ' + n}
              accessibilityState={{ selected }}
              onPress={() => updateView({ filter: selected ? 'all' : key })}
              style={({ pressed }) => ({
                flex: key === 'all' ? 0.8 : key === 'needs' ? 1.25 : 1.1,
                minHeight: 44,
                justifyContent: 'center',
                paddingHorizontal: 3,
                backgroundColor: selected ? c.accent : c.elevated,
                borderBottomColor: selected ? c.pressedEdge : c.shadow,
                borderBottomWidth: 3,
                opacity: pressed ? 0.65 : 1,
              })}
            >
              <Text
                style={[
                  s.muted,
                  {
                    textAlign: 'center',
                    color: selected ? c.ink : c.muted,
                    fontWeight: '700',
                  },
                ]}
              >
                {title} {n}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={[s.row, { gap: 6, flexWrap: 'wrap' }]}>
        {machines.length > 1 ? (
          <>
            <Button
              title="all machines"
              accessibilityLabel={
                fleet
                  ? 'Show only the active machine'
                  : 'Show all paired machines'
              }
              variant={fleet ? 'primary' : 'secondary'}
              icon={<Layers size={14} color={fleet ? c.ink : c.accent} />}
              onPress={() => updateView({ fleet: !fleet })}
              style={mini}
            />
            <Text numberOfLines={1} style={[s.muted, { flex: 1 }]}>
              {fleet
                ? reachable.length + '/' + hosts.length + ' online'
                : host.name}
            </Text>
            <IconButton
              label={searching ? 'Close search' : 'Search tasks'}
              size={38}
              onPress={() => {
                setSearching(!searching);
                setQuery('');
              }}
            >
              <Search color={searching ? c.accent : c.muted} size={17} />
            </IconButton>
          </>
        ) : (
          <View style={{ flex: 1 }}>
            <Field
              accessibilityLabel="Find a task or project"
              placeholder="Find task or group"
              value={query}
              onChangeText={setQuery}
              style={{ paddingLeft: 34 }}
            />
            <View
              pointerEvents="none"
              style={{ position: 'absolute', left: 10, top: 15 }}
            >
              <Search color={c.dim} size={15} />
            </View>
          </View>
        )}
        <Button
          title="limits"
          accessibilityLabel="Toggle remaining limits"
          variant={limits ? 'primary' : 'secondary'}
          onPress={() => updateView({ limits: !limits })}
          style={mini}
        />
      </View>
      {machines.length > 1 && searching && (
        <Field
          autoFocus
          accessibilityLabel="Find a task or project"
          placeholder="Find task or group"
          value={query}
          onChangeText={setQuery}
        />
      )}
      {limits && <QuotaPanel />}
      {fleet && machines.length > 1 && (
        <ScrollView horizontal contentContainerStyle={{ gap: 12 }}>
          {hosts.map((h) => (
            <Text
              key={h.id}
              style={[s.muted, { color: h.offline ? c.amber : c.muted }]}
            >
              {h.name} ·{' '}
              {h.offline
                ? 'offline'
                : !h.data
                  ? 'checking'
                  : h.data.agents.filter((a) => a.status === 'working').length +
                    ' running'}
            </Text>
          ))}
        </ScrollView>
      )}
      <View style={[s.between, { gap: 4 }]}>
        <Text numberOfLines={1} style={[s.eyebrow, { flex: 1 }]}>
          projects · {shown.length}
        </Text>
        {!query.trim() && shown.some((group) => group.tasks.length > 0) && (
          <Button
            title={expanded ? 'fold' : 'expand'}
            variant="ghost"
            onPress={() =>
              setFolds({
                ...folds,
                ...Object.fromEntries(
                  shown.map((g) => [foldKey(g.name), expanded]),
                ),
              })
            }
            style={mini}
          />
        )}
        <IconButton
          label="Toggle task details"
          size={38}
          onPress={() => updateView({ compact: !compact })}
        >
          <SlidersHorizontal size={16} color={compact ? c.accent : c.muted} />
        </IconButton>
        <Button
          title="group"
          accessibilityLabel="Create project group"
          variant="secondary"
          icon={<Plus size={14} color={c.accent} />}
          disabled={!data?.projects || offline}
          onPress={() => show({ kind: 'add' })}
          style={mini}
        />
      </View>
      {data && !data.projects && (
        <Text style={s.muted}>
          Using workspace names. Update the bridge to pin and reclassify groups.
        </Text>
      )}
      {!!error && !menu && <Notice danger message={error} />}
      {!shown.length && (
        <Text style={s.muted}>
          {query
            ? 'No matches.'
            : filter === 'needs'
              ? 'No reachable agents need you.'
              : filter === 'running'
                ? 'No agents running on reachable machines.'
                : 'No projects yet. Tap new to start a session.'}
        </Text>
      )}
      {shown.map((group) => {
        const live = group.tasks.filter((t) => !t.host.offline);
        const pins = group.pins.filter((h) => !h.offline);
        const attention = group.tasks.filter((t) => visible(t, 'needs')).length;
        const folded = closed(group.name);
        const plus = () => {
          if (live.length === 1) begin(live[0]);
          else show({ kind: 'launch', group });
        };
        return (
          <View
            key={group.name}
            style={{
              borderWidth: 1.5,
              borderColor: c.frame,
              backgroundColor: c.panel,
              boxShadow: [{ offsetX: 0, offsetY: 3, color: c.shadow }],
            }}
          >
            <View
              style={[
                s.row,
                {
                  gap: 2,
                  backgroundColor: c.panel,
                  paddingLeft: 8,
                },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: !folded }}
                accessibilityLabel={group.name + ', ' + group.total + ' tasks'}
                disabled={!!query.trim() || !group.total}
                onPress={() =>
                  setFolds({ ...folds, [foldKey(group.name)]: !folded })
                }
                style={[s.row, { gap: 5, flex: 1, minHeight: 44 }]}
              >
                {folded ? (
                  <ChevronRight size={15} color={c.muted} />
                ) : (
                  <ChevronDown size={15} color={c.muted} />
                )}
                <Text numberOfLines={1} style={[s.heading, { flexShrink: 1 }]}>
                  {group.name}
                </Text>
                <Text style={s.muted}>
                  {group.tasks.length}
                  {group.total !== group.tasks.length ? '/' + group.total : ''}
                </Text>
                {attention > 0 && folded && (
                  <Text style={[s.muted, { color: c.red }]}>● {attention}</Text>
                )}
              </Pressable>
              {(!group.total ? pins.length : live.length) > 0 && (
                <IconButton
                  label={'New terminal in ' + group.name}
                  onPress={plus}
                  size={44}
                >
                  <Plus size={19} color={c.accent} />
                </IconButton>
              )}
            </View>
            {!group.total &&
              pins.map((h) => (
                <Button
                  key={h.id}
                  title={'remove empty group · ' + h.name}
                  variant="ghost"
                  disabled={!complete}
                  style={mini}
                  onPress={() =>
                    show({ kind: 'remove', name: group.name, host: h })
                  }
                />
              ))}
            {!folded &&
              group.tasks.map((t) => {
                const mark = statusMark(t.status);
                const stale = t.host.offline;
                const Icon = stale
                  ? WifiOff
                  : !t.agent
                    ? Terminal
                    : t.status === 'blocked'
                      ? CircleHelp
                      : t.status === 'done'
                        ? CheckCheck
                        : t.status === 'working'
                          ? LoaderCircle
                          : Circle;
                const color = stale
                  ? c.dim
                  : t.agent
                    ? toneColor(mark.tone)
                    : c.accent;
                return (
                  <View
                    key={JSON.stringify([t.host.id, t.id])}
                    style={[
                      s.row,
                      {
                        gap: 0,
                        borderTopWidth: 1,
                        borderTopColor: c.line,
                        opacity: stale ? 0.72 : 1,
                      },
                    ]}
                  >
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={
                        'Open ' + t.title + ' on ' + t.host.name
                      }
                      disabled={stale || busy}
                      onPress={() => void open(t)}
                      onLongPress={
                        t.tag?.identity
                          ? () => show({ kind: 'assign', task: t })
                          : undefined
                      }
                      style={({ pressed }) => [
                        s.item,
                        { flex: 1 },
                        !stale &&
                          t.status === 'blocked' && {
                            backgroundColor: tint(c.red, 0.07),
                            borderLeftColor: c.red,
                          },
                        pressed && s.selected,
                      ]}
                    >
                      <View style={[s.row, { gap: 7 }]}>
                        <Icon size={16} color={color} />
                        <Text numberOfLines={1} style={[s.body, { flex: 1 }]}>
                          {t.title}
                        </Text>
                        <Text style={[s.eyebrow, { color }]}>
                          {stale
                            ? 'offline'
                            : compact
                              ? t.host.name.slice(0, 14)
                              : t.agent
                                ? t.status === 'done'
                                  ? 'review'
                                  : t.status === 'blocked'
                                    ? 'input'
                                    : mark.label
                                : 'shell'}
                        </Text>
                      </View>
                      {!compact && (
                        <View style={[s.row, { gap: 5, paddingLeft: 23 }]}>
                          <Monitor size={12} color={c.muted} />
                          <Text
                            numberOfLines={1}
                            style={[s.muted, { flex: 1 }]}
                          >
                            {[
                              t.host.name,
                              t.workspace !== group.name ? t.workspace : null,
                              t.agent?.kind,
                              t.agent?.name?.startsWith(
                                (t.agent.kind ?? '') + '-',
                              )
                                ? null
                                : t.agent?.name,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </Text>
                        </View>
                      )}
                    </Pressable>
                    {!stale && t.tag?.identity && (
                      <IconButton
                        size={40}
                        label={'Manage ' + t.title}
                        onPress={() => show({ kind: 'assign', task: t })}
                      >
                        <Ellipsis size={16} color={c.muted} />
                      </IconButton>
                    )}
                  </View>
                );
              })}
          </View>
        );
      })}
      <Sheet
        visible={!!menu}
        onClose={() => show(null)}
        title={
          menu?.kind === 'remove'
            ? 'remove group?'
            : menu?.kind === 'launch'
              ? 'new terminal'
              : menu?.kind === 'add'
                ? 'pin project group'
                : 'move tab to group'
        }
      >
        {menu?.kind === 'launch' && (
          <>
            <Text style={s.muted}>
              Choose the machine and folder for {menu.group.name}. You can
              choose an agent on the next screen.
            </Text>
            {menu.group.tasks
              .filter(
                (t) =>
                  hosts.some((h) => h.id === t.host.id && !h.offline) &&
                  !t.host.offline,
              )
              .map((t) => (
                <Pressable
                  key={JSON.stringify([t.host.id, t.id])}
                  accessibilityRole="button"
                  style={s.card}
                  onPress={() => begin(t)}
                >
                  <Text style={s.body}>
                    {t.host.name} · {t.workspace}
                  </Text>
                  <Text numberOfLines={1} style={s.muted}>
                    {t.title}
                  </Text>
                  <Text
                    numberOfLines={1}
                    ellipsizeMode="middle"
                    style={s.muted}
                  >
                    {shortPath(t.pane?.cwd || t.agent?.cwd)}
                  </Text>
                </Pressable>
              ))}
            {!menu.group.tasks.length &&
              menu.group.pins
                .filter((h) => reachable.some((live) => live.id === h.id))
                .map((h) => (
                  <Button
                    key={h.id}
                    title={'choose folder on ' + h.name}
                    onPress={() => {
                      show(null);
                      launch({
                        machineId: h.id,
                        workspaceId: null,
                        origin: { project: menu.group.name },
                      });
                    }}
                  />
                ))}
          </>
        )}
        {menu?.kind === 'remove' && (
          <>
            <Text style={s.body}>
              Remove the empty heading {menu.name} on {menu.host.name}? This
              leaves all terminals and files alone.
            </Text>
            <Button
              title="remove heading"
              variant="danger"
              busy={saving}
              onPress={() => void save(menu.name)}
            />
            <Button
              title="keep group"
              variant="secondary"
              disabled={saving}
              onPress={() => show(null)}
            />
          </>
        )}
        {(menu?.kind === 'assign' || menu?.kind === 'add') && (
          <>
            <Text style={s.muted}>
              {menu.kind === 'assign'
                ? menu.task.host.name +
                  ' · ' +
                  menu.task.title +
                  '\nThis changes the whole tab. Its files and processes stay where they are.'
                : 'Keep an empty heading on ' +
                  host.name +
                  ' until you remove it.'}
            </Text>
            <Field
              placeholder="project group name"
              value={name}
              onChangeText={setName}
              maxLength={80}
              autoCapitalize="words"
              editable={!saving}
            />
            {menu.kind === 'assign' && (
              <ScrollView horizontal contentContainerStyle={{ gap: 6 }}>
                {groups.map((g) => (
                  <Button
                    key={g.name}
                    title={g.name}
                    style={mini}
                    variant="secondary"
                    disabled={saving}
                    onPress={() => setName(g.name)}
                  />
                ))}
              </ScrollView>
            )}
            <Button
              disabled={!name.trim()}
              busy={saving}
              title={menu.kind === 'add' ? 'pin group' : 'move tab'}
              onPress={() => void save(name.trim())}
            />
            {menu.kind === 'assign' && (
              <>
                {menu.task.tag?.suggestion && (
                  <Button
                    disabled={saving}
                    variant="secondary"
                    title={'use folder match · ' + menu.task.tag.suggestion}
                    onPress={() => void save(menu.task.tag!.suggestion)}
                  />
                )}
                <Button
                  disabled={saving}
                  variant="secondary"
                  title={'reset · ' + menu.task.tag?.base}
                  onPress={() => void save(null)}
                />
                <Button
                  disabled={saving}
                  variant="ghost"
                  title="new terminal here"
                  onPress={() => begin(menu.task)}
                />
              </>
            )}
          </>
        )}
        {!!error && <Notice message={error} danger />}
      </Sheet>
    </View>
  );
}
