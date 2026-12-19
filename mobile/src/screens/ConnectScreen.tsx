import { router } from 'expo-router';
import brand from '../../assets/maki-night.png';
import { useRef, useState } from 'react';
import {
  Image,
  Linking,
  KeyboardAvoidingView,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { ArrowRight, LockKeyhole, ScanQrCode } from 'lucide-react-native';
import { useSession } from '@/lib/session-context';
import { pairingError } from '@/lib/errors';
import {
  NOT_A_CODE,
  parsePairingCode,
  SCAN_UNAVAILABLE,
  type PairingCode,
} from '@/lib/pairing';
import { canScan, scanCode } from '@/lib/scan';
import { Button, c, Field, Notice, s, Screen } from '@/components/ui';

export function ConnectScreen() {
  const { startDemo, connect, storageError, reload } = useSession();
  const [url, setUrl] = useState('');
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const checking = useRef<AbortController | null>(null);
  const scanning = useRef(false);
  // Values are passed in: after a scan, the fields' state has not landed yet.
  const submit = async (input: {
    url: string;
    token: string;
    name?: string;
  }) => {
    const controller = new AbortController();
    checking.current = controller;
    setBusy(true);
    setError('');
    try {
      await connect(input.url, input.token, input.name, controller.signal);
    } catch (reason) {
      // Cancelled by the user: nothing to report.
      if (controller.signal.aborted) return;
      setError(pairingError(reason));
    } finally {
      checking.current = null;
      setBusy(false);
    }
  };
  const scan = async () => {
    if (scanning.current) return;
    scanning.current = true;
    setError('');
    try {
      let text: string | null;
      try {
        text = await scanCode();
      } catch {
        setError(SCAN_UNAVAILABLE);
        return;
      }
      if (text === null) return;
      let code: PairingCode;
      try {
        code = parsePairingCode(text);
      } catch {
        setError(NOT_A_CODE);
        return;
      }
      setUrl(code.url);
      setToken(code.token);
      await submit({
        url: code.url,
        token: code.token,
        name: code.name ?? undefined,
      });
    } finally {
      scanning.current = false;
    }
  };
  return (
    <Screen>
      {/* Edge-to-edge Android does not resize for the keyboard, so pad on both
          platforms; the ScrollView then keeps the focused field in view. */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[s.page, { flexGrow: 1, paddingTop: 12 }]}
        >
          <Image
            source={brand}
            accessibilityLabel="Maki. One quiet view of your fleet."
            resizeMode="contain"
            style={{ width: '100%', height: undefined, aspectRatio: 2.4 }}
          />
          <Text style={s.title}>Pair a computer</Text>
          <Text style={[s.body, { color: c.muted }]}>
            Maki is an unofficial Herdr companion. Connect to your computer’s
            bridge over Tailscale to manage agents and terminals.
          </Text>
          {!busy && !storageError && (
            <Button
              title="Try offline demo"
              variant="secondary"
              onPress={startDemo}
            />
          )}
          {!busy && (
            <Button
              title="Widgets & alerts"
              variant="ghost"
              onPress={() => router.push('/widgets')}
            />
          )}
          {canScan() && !busy && (
            <Button
              title="Scan code"
              variant="secondary"
              accessibilityLabel="Scan the pairing code from your computer"
              icon={<ScanQrCode size={16} color={c.text} />}
              onPress={() => void scan()}
            />
          )}
          <Field
            label="Bridge address"
            accessibilityLabel="Bridge address"
            placeholder="http://100.x.x.x:8787"
            keyboardType="url"
            value={url}
            onChangeText={setUrl}
            editable={!busy}
            autoComplete="off"
          />
          {storageError && (
            <>
              <Notice message={storageError} danger />
              <Button
                title="retry saved machines"
                variant="secondary"
                onPress={() => {
                  void reload().catch(() =>
                    setError(
                      'Secure storage is still unavailable. Please try again.',
                    ),
                  );
                }}
              />
            </>
          )}
          <Field
            label="Pairing token"
            accessibilityLabel="Pairing token"
            placeholder="Paste pairing token"
            value={token}
            onChangeText={setToken}
            secureTextEntry
            editable={!busy}
            autoComplete="off"
          />
          {!!error && <Notice message={error} danger />}
          <Button
            title="Connect"
            accessibilityLabel="Connect to Herdr"
            onPress={() => void submit({ url, token })}
            busy={busy}
            disabled={!url.trim() || !token.trim()}
            icon={<ArrowRight size={17} color={c.ink} />}
          />
          {busy && (
            <Button
              title="cancel"
              variant="secondary"
              accessibilityLabel="Cancel connecting"
              onPress={() => checking.current?.abort()}
            />
          )}
          <View style={{ flex: 1, minHeight: 12 }} />
          <View style={[s.card, { backgroundColor: 'transparent' }]}>
            <Text style={s.heading}>On your computer</Text>
            <Text style={s.muted}>
              Turn on Tailscale on your phone and computer. Run the Maki bridge
              on your computer, then{' '}
              {canScan()
                ? 'scan the code that npm run pairing -w bridge prints, or '
                : ''}
              enter its address and pairing token above.
            </Text>
            <View style={s.row}>
              <LockKeyhole size={13} color={c.dim} />
              <Text style={[s.eyebrow, { flex: 1 }]}>
                Your token stays in this device’s secure storage.
              </Text>
            </View>
          </View>
          <Button
            variant="secondary"
            title="Privacy policy"
            onPress={() =>
              void Linking.openURL(
                'https://github.com/nihey/maki/blob/main/PRIVACY.md',
              ).catch(() => {})
            }
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
