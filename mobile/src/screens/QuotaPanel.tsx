import { useCallback } from 'react';
import { Text, View } from 'react-native';
import { s, c } from '@/components/ui';
import { useSession } from '@/lib/session-context';
import { balanceText } from '@/lib/projects';
import { BALANCES } from '@/lib/graphql';
import { usePoll } from '@/hooks/usePoll';
import { isOutdated } from '@/lib/sessions';

type Balance = {
  provider: string;
  fiveHour: number | null;
  weekly: number | null;
  status: string | null;
};
function BalanceMeter({
  value,
  provider,
}: {
  value: number | null;
  provider: string;
}) {
  const text = balanceText(value);
  const color =
    value === null || text === '—'
      ? c.dim
      : value <= 10
        ? c.red
        : value <= 25
          ? c.amber
          : provider === 'Claude'
            ? c.green
            : provider === 'Codex'
              ? c.accent
              : c.review;
  return (
    <View style={{ width: 66, gap: 3 }}>
      <Text style={[s.muted, { textAlign: 'right', color }]}>{text}</Text>
      {value !== null && text !== '—' && (
        <View style={{ flexDirection: 'row', gap: 2 }}>
          {Array.from({ length: 10 }, (_, i) => (
            <View
              key={i}
              style={{
                height: 5,
                flex: 1,
                backgroundColor: c.line,
              }}
            >
              <View
                style={{
                  height: 5,
                  backgroundColor: color,
                  width: `${Math.max(0, Math.min(100, (value - i * 10) * 10))}%`,
                }}
              />
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
export function QuotaPanel() {
  const { activeMachine, client } = useSession();
  const read = useCallback(async () => {
    const result = await client?.query<{ balances: Balance[] | null }>({
      query: BALANCES,
    });
    return result?.data?.balances ?? null;
  }, [client]);
  const { data, error, loading } = usePoll(read, 10000);
  const message = loading
    ? 'Checking limits…'
    : error
      ? isOutdated(error)
        ? 'Update the bridge for account limits.'
        : 'Cannot reach the quota provider.'
      : data === null
        ? 'Enable the quota source on this bridge.'
        : !data?.length
          ? 'Check the quota source on this bridge.'
          : null;
  return (
    <View style={[s.card, { gap: 4, paddingVertical: 10 }]}>
      <View style={s.row}>
        <Text numberOfLines={1} style={[s.muted, { flex: 1, color: c.accent }]}>
          Remaining · {activeMachine?.name}
        </Text>
        {['5h', '7d'].map((k) => (
          <Text
            key={k}
            style={[
              s.muted,
              { width: 66, textAlign: 'right', color: c.accent },
            ]}
          >
            {k}
          </Text>
        ))}
      </View>
      {message ? (
        <Text style={s.muted}>{message}</Text>
      ) : (
        data?.map((b) => (
          <View key={b.provider} style={s.row}>
            <Text style={[s.muted, { flex: 1 }]}>
              {b.provider}
              {b.status ? ' · ' + b.status : ''}
            </Text>
            {[b.fiveHour, b.weekly].map((v, i) =>
              v === null &&
              b.provider === 'Codex' &&
              (b.weekly !== null || b.fiveHour !== null) ? (
                <Text
                  key={i}
                  style={[s.muted, { width: 66, textAlign: 'right' }]}
                >
                  n/a
                </Text>
              ) : (
                <BalanceMeter key={i} value={v} provider={b.provider} />
              ),
            )}
          </View>
        ))
      )}
    </View>
  );
}
