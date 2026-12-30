import { useEffect, useState } from 'react';
import {
  AppState,
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { router } from 'expo-router';
import { ArrowLeft, Bell, Plus } from 'lucide-react-native';
import { WidgetPreview } from 'react-native-android-widget';
import { Button, c, IconButton, Notice, s, Screen } from '@/components/ui';
import { useSession } from '@/lib/session-context';
import { alertStatus, changeAlerts, type PermissionState } from '@/lib/alerts';
import { widgetKinds, titles, type WidgetKind } from '@/lib/home';
import { androidSizes, iosSizes, previewBox } from '@/lib/widget-sizes';
import { snapshotOf, type WidgetState } from '@/lib/widget';
import { AgentsWidget } from '@/widget/AgentsWidget';
import { pinAgentWidget } from '@/widget/update';
import overviewSmall from '../../assets/AgentStatus-ios-small.png';
import overviewLarge from '../../assets/AgentStatus-ios-large.png';
import inboxSmall from '../../assets/AgentInbox-ios-small.png';
import inboxLarge from '../../assets/AgentInbox-ios-large.png';
import runningSmall from '../../assets/AgentRunning-ios-small.png';
import runningLarge from '../../assets/AgentRunning-ios-large.png';
import overview from '../../assets/AgentStatus-ios.png';
import inbox from '../../assets/AgentInbox-ios.png';
import running from '../../assets/AgentRunning-ios.png';

const iosSamples = {
  AgentStatus: { Small: overviewSmall, Medium: overview, Large: overviewLarge },
  AgentInbox: { Small: inboxSmall, Medium: inbox, Large: inboxLarge },
  AgentRunning: { Small: runningSmall, Medium: running, Large: runningLarge },
};
const captions = {
  AgentStatus: 'Input, working and idle counts. Completed tasks count as idle.',
  AgentInbox:
    'Requests for input come first, followed by completed work to review.',
  AgentRunning:
    'Only agents currently working. Idle sessions stay out of this list.',
};
const android = Platform.OS === 'android';
const examples: WidgetState = {
  kind: 'machine',
  machine: { id: 'example', name: 'Studio' },
  refreshing: false,
  problem: null,
  snapshot: snapshotOf(
    {
      computerStats: {
        load1: 2.48,
        memoryAvailableBytes: 12 * 1024 ** 3,
        swapFreeBytes: 5.5 * 1024 ** 3,
        swapTotalBytes: 8 * 1024 ** 3,
        load5: 1.86,
        load15: 1.27,
        logicalCpus: 8,
        memoryStallPercent: 0.32,
        memoryPressureLevel: null,
      },
      workspaces: ['Orbit', 'Notes', 'Atlas'].map((label) => ({
        id: label,
        label,
      })),
      agents: [
        ['Orbit', 'Claude', 'Choose a database', 'blocked'],
        ['Orbit', 'Agy', 'Review onboarding', 'done'],
        ['Orbit', 'Codex', 'Compile release', 'working'],
        ['Notes', 'Codex', 'Run checks', 'working'],
        ['Atlas', 'Agy', 'Build search index', 'working'],
        ['Orbit', 'Claude', 'Update icons', 'idle'],
        ['Notes', 'Agy', 'Draft notes', 'idle'],
      ].map(([workspaceId, kind, title, status], i) => ({
        paneId: 'example-' + i,
        workspaceId,
        kind,
        title,
        status,
        name: null,
      })),
    },
    new Date(2026, 0, 1, 9, 41).getTime(),
  ),
};

function Alerts() {
  const [state, setState] = useState<PermissionState>();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    const read = () =>
      void alertStatus()
        .then((value) => {
          if (live) setState(value);
        })
        .catch(() => {
          if (live)
            setError('Unable to check notifications. Try again in Settings.');
        });
    read();
    const listener = AppState.addEventListener('change', (value) => {
      if (value === 'active') read();
    });
    return () => {
      live = false;
      listener.remove();
    };
  }, []);
  async function toggle() {
    setWorking(true);
    setError('');
    try {
      if (state === 'settings') await Linking.openSettings();
      else {
        const updated = await changeAlerts(state !== 'enabled');
        setState(updated);
        if (updated !== 'enabled' && state !== 'enabled')
          setError('Permission was not granted. Notifications are off.');
      }
    } catch {
      setError('Could not change notifications. Check system settings.');
    } finally {
      setWorking(false);
    }
  }
  return (
    <View style={{ gap: 10 }}>
      <View style={s.row}>
        <Bell size={18} color={c.accent} />
        <Text style={s.heading}>Agent notifications</Text>
      </View>
      <Text style={s.muted}>
        Get a local alert when an agent on the active computer starts waiting
        for input. No task names or messages appear in the alert.
      </Text>
      <Text style={s.muted}>
        {android
          ? 'Checks run on the home screen in Maki and when a placed widget refreshes, usually every 30 minutes.'
          : 'Checks run while viewing the Maki home screen. Reopen Maki for updates.'}
      </Text>
      <Button
        onPress={() => void toggle()}
        busy={working}
        disabled={!state}
        title={
          state === 'settings'
            ? 'Open notification settings'
            : state === 'enabled'
              ? 'Turn off notifications'
              : 'Enable notifications'
        }
        variant={state === 'enabled' ? 'secondary' : 'primary'}
      />
      {!!error && <Notice message={error} danger />}
    </View>
  );
}

export default function Widgets() {
  const { demo, ready } = useSession();
  const [kind, setKind] = useState<WidgetKind>('AgentInbox');
  const [hint, setHint] = useState('');
  const { width, fontScale } = useWindowDimensions();
  const [selected, setSelected] = useState(
    android ? androidSizes.indexOf('4×2') : iosSizes.indexOf('Medium'),
  );
  const sizes = android ? androidSizes : iosSizes;
  const size = sizes[selected];
  const box = previewBox(size, width - 40);
  return (
    <Screen>
      <ScrollView contentContainerStyle={[s.page, { gap: 16 }]}>
        <View style={s.row}>
          <IconButton
            label="Back"
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace('/')
            }
          >
            <ArrowLeft size={20} color={c.text} />
          </IconButton>
          <Text style={s.title}>Widgets & alerts</Text>
        </View>
        <Text style={s.muted}>
          Follow the active computer from your home screen. These examples use
          fictional agents and readings.
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {widgetKinds.map((key) => (
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: kind === key }}
              key={key}
              onPress={() => {
                setKind(key);
                setHint('');
              }}
              style={{
                paddingVertical: 12,
                paddingHorizontal: 10,
                backgroundColor: key === kind ? c.accent : c.panel,
              }}
            >
              <Text
                style={[
                  s.muted,
                  { fontWeight: '700', color: key === kind ? c.bg : c.text },
                ]}
              >
                {key === 'AgentStatus' ? 'Overview' : titles[key]}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={{ gap: 6 }}>
          <Text style={s.eyebrow}>Preview size</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {sizes.map((label, i) => (
              <Pressable
                key={label}
                accessibilityRole="radio"
                accessibilityState={{ checked: i === selected }}
                accessibilityLabel={label.replace('×', ' by ')}
                onPress={() => setSelected(i)}
                style={{
                  minHeight: 44,
                  minWidth: android ? 56 : 84,
                  paddingHorizontal: 10,
                  justifyContent: 'center',
                  alignItems: 'center',
                  borderRadius: 6,
                  borderWidth: 1,
                  borderColor: i === selected ? c.green : c.line,
                  backgroundColor: i === selected ? c.elevated : c.bg,
                }}
              >
                <Text
                  style={[
                    s.body,
                    { color: i === selected ? c.green : c.muted },
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View
          pointerEvents="none"
          accessible
          accessibilityLabel={
            titles[kind] + ', ' + size + '. Example. ' + captions[kind]
          }
          style={{
            alignSelf: 'center',
            ...box,
          }}
        >
          {android ? (
            <WidgetPreview
              key={kind + size}
              {...box}
              renderWidget={(dimensions) => (
                <AgentsWidget
                  {...dimensions}
                  state={examples}
                  kind={kind}
                  fontScale={fontScale}
                />
              )}
            />
          ) : (
            <Image source={iosSamples[kind][iosSizes[selected]]} style={box} />
          )}
        </View>
        <Text style={s.body}>{captions[kind]}</Text>
        <Text style={s.muted}>
          Where space allows, widgets show 1-, 5- and 15-minute load averages,
          memory pressure and free swap at the time shown. Tap the reading in
          Maki for details.
        </Text>
        {demo ? (
          <Notice message="Leave the demo to add widgets or turn on notifications." />
        ) : android ? (
          <Button
            title={'Add ' + titles[kind]}
            variant="secondary"
            icon={<Plus size={16} color={c.text} />}
            onPress={() =>
              void pinAgentWidget(kind).then((ok) =>
                setHint(
                  ok
                    ? ''
                    : 'Long-press your home screen, choose Widgets and find Maki.',
                ),
              )
            }
          />
        ) : (
          <Notice message="Touch and hold your Home Screen, then choose Edit → Add Widget → Maki. Select a size and tap Add Widget." />
        )}
        {!!hint && <Notice message={hint} />}
        <Text style={s.muted}>
          {android
            ? 'After adding, touch and hold the widget and drag its edges to resize. Your launcher sets the grid. Larger sizes show task titles and a refresh button.'
            : 'Widgets show the last reading from Maki. After 15 minutes they ask you to reopen the app.'}
        </Text>
        <View style={{ height: 1, backgroundColor: c.line }} />
        {!demo && ready && <Alerts />}
      </ScrollView>
    </Screen>
  );
}
