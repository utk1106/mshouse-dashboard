import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Period } from '../api/endpoints';
import { DashboardAPI } from '../api/endpoints';
import type { SalespersonResponse, SalespersonStat } from '../api/types';
import { ErrorBanner } from '../components/ErrorBanner';
import { PeriodChips } from '../components/PeriodChips';
import { C } from '../tokens';
import { errorMessage, fDate, fKWD, fNum } from '../utils/format';

export function SalespersonScreen() {
  const [period, setPeriod] = useState<Period>('today');
  const [data, setData] = useState<SalespersonResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async (p: Period) => {
    setLoading(true);
    setErr(null);
    try {
      const { data: res } = await DashboardAPI.salesperson(p);
      setData(res);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(period); }, [period, load]);

  const topRevenue = data?.salespeople[0]?.total_revenue ?? 0;

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={['bottom']}>
      <PeriodChips value={period} onChange={p => setPeriod(p)} />

      {data != null && (
        <Text className="text-caption text-ink-faint text-center mb-1">
          {fDate(data.date_from)} — {fDate(data.date_to)}
          {data.salespeople.length > 0 &&
            `  ·  ${data.salespeople.length} member${data.salespeople.length > 1 ? 's' : ''}`}
        </Text>
      )}

      {!data && loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={C.brand} />
        </View>
      ) : (
        <ScrollView
          contentContainerClassName="px-4 pb-6 gap-3"
          refreshControl={
            <RefreshControl
              refreshing={loading}
              onRefresh={() => load(period)}
              tintColor={C.brand}
              colors={[C.brand]}
            />
          }
        >
          {err != null ? (
            <ErrorBanner message={err} onRetry={() => load(period)} />
          ) : data?.salespeople.length === 0 ? (
            <Text className="text-body text-ink-muted text-center mt-12">
              No sales data for this period.
            </Text>
          ) : data != null ? (
            data.salespeople.map((sp, i) => (
              <PersonCard
                key={sp.user_id}
                sp={sp}
                rank={i + 1}
                topRevenue={topRevenue}
              />
            ))
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function PersonCard({ sp, rank, topRevenue }: { sp: SalespersonStat; rank: number; topRevenue: number }) {
  const barPct = topRevenue > 0 ? (sp.total_revenue / topRevenue) * 100 : 0;
  const initials = sp.name
    .split(' ')
    .slice(0, 2)
    .map(w => w.charAt(0).toUpperCase())
    .join('');

  const rankColors = ['bg-gold', 'bg-ink-faint', 'bg-down'] as const;
  const avatarBg = rank <= 3 ? rankColors[rank - 1] : 'bg-brand-muted';

  return (
    <View className="bg-surface rounded-2xl border border-line p-4">
      {/* Header row */}
      <View className="flex-row items-center mb-3">
        <View className={`w-10 h-10 rounded-full ${avatarBg} items-center justify-center mr-3`}>
          <Text className="text-label font-bold text-ink-inverse">{initials}</Text>
        </View>
        <View className="flex-1">
          <Text className="text-label font-semibold text-ink">{sp.name}</Text>
          <Text className="text-caption text-ink-faint mt-0.5">
            #{rank} · {fNum(sp.order_count)} order{sp.order_count !== 1 ? 's' : ''}
          </Text>
        </View>
        <View className="items-end">
          <Text
            className="text-label font-semibold text-ink"
            style={{ fontVariant: ['tabular-nums'] }}
          >
            {fKWD(sp.total_revenue)}
          </Text>
          <Text className="text-caption text-ink-faint mt-0.5">
            {sp.revenue_pct.toFixed(1)}% of team
          </Text>
        </View>
      </View>

      {/* Revenue bar */}
      <View className="h-1.5 bg-line-subtle rounded-full overflow-hidden mb-2">
        <View
          className="h-1.5 bg-brand rounded-full"
          style={{ width: `${Math.min(barPct, 100)}%` }}
        />
      </View>

      <Text className="text-caption text-ink-faint">
        Avg {fKWD(sp.avg_order_value)} / order
      </Text>
    </View>
  );
}
