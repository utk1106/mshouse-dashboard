import { ArrowDownLeft, ArrowUpRight } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Period } from '../api/endpoints';
import { DashboardAPI } from '../api/endpoints';
import type { CashFlowEntry, CashMovementResponse } from '../api/types';
import { ErrorBanner } from '../components/ErrorBanner';
import { PeriodChips } from '../components/PeriodChips';
import { SectionHeader } from '../components/SectionHeader';
import { C } from '../tokens';
import { errorMessage, fDate, fKWD } from '../utils/format';

export function CashMovementScreen() {
  const [period, setPeriod] = useState<Period>('week');
  const [data, setData] = useState<CashMovementResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async (p: Period) => {
    setLoading(true);
    setErr(null);
    try {
      const { data: res } = await DashboardAPI.cashMovement(p);
      setData(res);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(period); }, [period, load]);

  const netPositive = (data?.net ?? 0) >= 0;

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
              {/* Summary cards */}
              <View className="flex-row mx-3 mt-2 gap-0">
                <View className="flex-1 bg-up-bg rounded-2xl p-4 mx-1 border border-up border-opacity-20">
                  <View className="flex-row items-center gap-1.5 mb-1">
                    <ArrowDownLeft size={14} color={C.up} strokeWidth={2} />
                    <Text className="text-caption font-medium text-up">Money In</Text>
                  </View>
                  <Text className="text-title font-bold text-up" style={{ fontVariant: ['tabular-nums'] }}>
                    {fKWD(data.total_inbound)}
                  </Text>
                  <Text className="text-micro text-up mt-0.5">POS collected</Text>
                </View>

                <View className="flex-1 bg-down-bg rounded-2xl p-4 mx-1 border border-down border-opacity-20">
                  <View className="flex-row items-center gap-1.5 mb-1">
                    <ArrowUpRight size={14} color={C.down} strokeWidth={2} />
                    <Text className="text-caption font-medium text-down">Money Out</Text>
                  </View>
                  <Text className="text-title font-bold text-down" style={{ fontVariant: ['tabular-nums'] }}>
                    {fKWD(data.total_outbound)}
                  </Text>
                  <Text className="text-micro text-down mt-0.5">Vendor payments</Text>
                </View>
              </View>

              {/* Net */}
              <View className={`mx-4 mt-3 rounded-2xl p-4 border ${netPositive ? 'bg-up-bg border-up' : 'bg-down-bg border-down'}`}
                style={{ borderOpacity: 0.2 }}
              >
                <Text className={`text-caption font-medium mb-1 ${netPositive ? 'text-up' : 'text-down'}`}>
                  Net Cash Flow
                </Text>
                <Text
                  className={`text-display font-bold ${netPositive ? 'text-up' : 'text-down'}`}
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  {data.net >= 0 ? '+' : ''}{fKWD(data.net)}
                </Text>
              </View>

              {/* Daily entries */}
              {data.entries.length > 0 && (
                <View className="bg-surface mx-4 mt-3 rounded-2xl border border-line overflow-hidden">
                  <SectionHeader label="Daily Breakdown" />
                  {data.entries.map((e, i) => (
                    <EntryRow key={e.date} entry={e} last={i === data.entries.length - 1} />
                  ))}
                </View>
              )}

              {data.entries.length === 0 && !loading && (
                <Text className="text-body text-ink-muted text-center mt-12">
                  No cash movement for this period.
                </Text>
              )}
            </>
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function EntryRow({ entry, last }: { entry: CashFlowEntry; last: boolean }) {
  const net = entry.inbound - entry.outbound;
  const maxVal = Math.max(entry.inbound, entry.outbound, 1);
  const inPct = (entry.inbound / maxVal) * 100;
  const outPct = (entry.outbound / maxVal) * 100;

  return (
    <View className={`px-4 py-3 ${last ? '' : 'border-b border-line-subtle'}`}>
      <View className="flex-row items-center mb-2">
        <Text className="flex-1 text-label text-ink">{fDate(entry.date)}</Text>
        <Text
          className={`text-label font-semibold ${net >= 0 ? 'text-up' : 'text-down'}`}
          style={{ fontVariant: ['tabular-nums'] }}
        >
          {net >= 0 ? '+' : ''}{fKWD(net)}
        </Text>
      </View>
      {/* Inbound bar */}
      {entry.inbound > 0 && (
        <View className="flex-row items-center gap-2 mb-1">
          <Text className="text-micro text-ink-faint w-16">In</Text>
          <View className="flex-1 h-1.5 bg-line-subtle rounded-full overflow-hidden">
            <View className="h-1.5 bg-up rounded-full" style={{ width: `${inPct}%` }} />
          </View>
          <Text className="text-micro text-up w-20 text-right" style={{ fontVariant: ['tabular-nums'] }}>
            {fKWD(entry.inbound)}
          </Text>
        </View>
      )}
      {/* Outbound bar */}
      {entry.outbound > 0 && (
        <View className="flex-row items-center gap-2">
          <Text className="text-micro text-ink-faint w-16">Out</Text>
          <View className="flex-1 h-1.5 bg-line-subtle rounded-full overflow-hidden">
            <View className="h-1.5 bg-down rounded-full" style={{ width: `${outPct}%` }} />
          </View>
          <Text className="text-micro text-down w-20 text-right" style={{ fontVariant: ['tabular-nums'] }}>
            {fKWD(entry.outbound)}
          </Text>
        </View>
      )}
    </View>
  );
}
