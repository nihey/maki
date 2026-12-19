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
import { snapshotOf, type WidgetState } from '@/lib/widget';
import { AgentsWidget } from '@/widget/AgentsWidget';
import { pinAgentWidget } from '@/widget/update';
import overview from '../../assets/AgentStatus-ios.png';
import inbox from '../../assets/AgentInbox-ios.png';
import running from '../../assets/AgentRunning-ios.png';

const iosSamples = {
  AgentStatus: overview,
  AgentInbox: inbox,
  AgentRunning: running,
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
  const { width } = useWindowDimensions();
  const size = Math.floor(Math.min(width - 40, 390));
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
          fictional agents.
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
        <View
          pointerEvents="none"
          accessible
          accessibilityLabel={titles[kind] + '. Example. ' + captions[kind]}
          style={{
            alignSelf: 'center',
            width: size,
            backgroundColor: c.frame,
            borderRadius: 16,
          }}
        >
          {android ? (
            <WidgetPreview
              key={kind}
              width={size}
              height={170}
              renderWidget={(box) => (
                <AgentsWidget {...box} state={examples} kind={kind} />
              )}
            />
          ) : (
            <Image
              source={iosSamples[kind]}
              style={{ width: size, height: (size * 164) / 352 }}
            />
          )}
        </View>
        <Text style={s.body}>{captions[kind]}</Text>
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
            ? 'Agent and task titles are visible on placed widgets. Tap ↻ to update.'
            : 'Widgets show the last reading from Maki. After 15 minutes they ask you to reopen the app.'}
        </Text>
        <View style={{ height: 1, backgroundColor: c.line }} />
        {!demo && ready && <Alerts />}
      </ScrollView>
    </Screen>
  );
}
