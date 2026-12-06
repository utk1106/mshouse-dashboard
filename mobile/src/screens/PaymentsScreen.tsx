import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Period } from '../api/endpoints';
import { DashboardAPI } from '../api/endpoints';
import type { PaymentMethod, PaymentSummary } from '../api/types';
import { ErrorBanner } from '../components/ErrorBanner';
import { MetricHero } from '../components/MetricHero';
import { PeriodChips } from '../components/PeriodChips';
import { SectionHeader } from '../components/SectionHeader';
import { C } from '../tokens';
import { errorMessage, fDate, fKWD, fNum } from '../utils/format';

const METHOD_COLORS = ['bg-brand', 'bg-gold', 'bg-info', 'bg-warn', 'bg-down'];

export function PaymentsScreen() {
  const [period, setPeriod] = useState<Period>('today');
  const [data, setData] = useState<PaymentSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async (p: Period) => {
    setLoading(true);
    setErr(null);
    try {
      const { data: res } = await DashboardAPI.payments(p);
      setData(res);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(period); }, [period, load]);

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={['bottom']}>
      <PeriodChips value={period} onChange={p => setPeriod(p)} />

      {data != null && (
        <Text className="text-caption text-ink-faint text-center mb-1">
          {fDate(data.date_from)} — {fDate(data.date_to)}
        </Text>
      )}

      {!data && loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={C.brand} />
        </View>
      ) : (
        <ScrollView
          contentContainerClassName="pb-6"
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
          ) : data != null ? (
            <>
              <View className="bg-surface mx-4 mt-2 rounded-2xl border border-line overflow-hidden">
                <MetricHero label="Total Collected" value={fKWD(data.total_collected)} />
              </View>

              {data.methods.length > 0 && (
                <View className="bg-surface mx-4 mt-3 rounded-2xl border border-line overflow-hidden">
                  <SectionHeader label="By Payment Method" />
                  {data.methods.map((m, i) => (
                    <MethodRow key={m.method_id} method={m} index={i} colorClass={METHOD_COLORS[i % METHOD_COLORS.length]!} />
                  ))}
                </View>
              )}

              {data.methods.length === 0 && !loading && (
                <Text className="text-body text-ink-muted text-center mt-12">
                  No payments recorded for this period.
                </Text>
              )}
            </>
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function MethodRow({ method, index, colorClass }: { method: PaymentMethod; index: number; colorClass: string }) {
  return (
    <View className="px-4 py-3 border-b border-line-subtle">
      <View className="flex-row items-center mb-2">
        <View className={`w-2 h-2 rounded-full ${colorClass} mr-2.5`} />
        <Text className="flex-1 text-label text-ink" numberOfLines={1}>{method.method_name}</Text>
        <Text className="text-label font-semibold text-ink" style={{ fontVariant: ['tabular-nums'] }}>
          {fKWD(method.amount)}
        </Text>
      </View>
      <View className="flex-row items-center ml-4.5 gap-2">
        <View className="flex-1 h-1.5 bg-line-subtle rounded-full overflow-hidden">
          <View
            className={`h-1.5 ${colorClass} rounded-full`}
            style={{ width: `${Math.min(method.pct, 100)}%` }}
          />
        </View>
        <Text className="text-caption text-ink-faint">
          {fNum(method.count)} txn · {method.pct.toFixed(1)}%
        </Text>
      </View>
    </View>
  );
}
