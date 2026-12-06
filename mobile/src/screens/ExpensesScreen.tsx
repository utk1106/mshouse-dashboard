import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Period } from '../api/endpoints';
import { DashboardAPI } from '../api/endpoints';
import type { ExpenseSummary, ExpenseVendor } from '../api/types';
import { ChangeChip } from '../components/ChangeChip';
import { ErrorBanner } from '../components/ErrorBanner';
import { MetricCard } from '../components/MetricCard';
import { MetricHero } from '../components/MetricHero';
import { PeriodChips } from '../components/PeriodChips';
import { SectionHeader } from '../components/SectionHeader';
import { C } from '../tokens';
import { errorMessage, fDate, fKWD, fNum } from '../utils/format';

export function ExpensesScreen() {
  const [period, setPeriod] = useState<Period>('today');
  const [data, setData] = useState<ExpenseSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async (p: Period) => {
    setLoading(true);
    setErr(null);
    try {
      const { data: res } = await DashboardAPI.expenses(p);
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
                <MetricHero
                  label="Total Expenses"
                  value={fKWD(data.total_expenses)}
                  change={<ChangeChip value={data.vs_previous.expense_change_pct} invert />}
                />
              </View>

              <View className="flex-row mx-3 mt-3">
                <MetricCard
                  label="Vendor Bills"
                  value={fNum(data.bill_count)}
                  sub={<ChangeChip value={data.vs_previous.bill_count_change_pct} invert />}
                />
                <View className="flex-1 mx-1" />
              </View>

              {data.top_vendors.length > 0 && (
                <View className="bg-surface mx-4 mt-3 rounded-2xl border border-line overflow-hidden">
                  <SectionHeader label="Top Vendors" />
                  {data.top_vendors.map((v, i) => (
                    <VendorRow key={v.vendor_id} vendor={v} index={i} />
                  ))}
                </View>
              )}
            </>
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function VendorRow({ vendor, index }: { vendor: ExpenseVendor; index: number }) {
  return (
    <View className="px-4 py-3 border-b border-line-subtle">
      <View className="flex-row items-center mb-1.5">
        <Text className="text-micro font-bold text-ink-faint w-5 mr-3 text-center">{index + 1}</Text>
        <Text className="flex-1 text-label text-ink" numberOfLines={1}>{vendor.vendor_name}</Text>
        <Text className="text-label font-semibold text-ink" style={{ fontVariant: ['tabular-nums'] }}>
          {fKWD(vendor.total)}
        </Text>
      </View>
      <View className="flex-row items-center ml-8 gap-2">
        <View className="flex-1 h-1 bg-line-subtle rounded-full overflow-hidden">
          <View
            className="h-1 bg-warn rounded-full"
            style={{ width: `${Math.min(vendor.pct, 100)}%` }}
          />
        </View>
        <Text className="text-caption text-ink-faint">
          {fNum(vendor.bill_count)} bill{vendor.bill_count !== 1 ? 's' : ''} · {vendor.pct}%
        </Text>
      </View>
    </View>
  );
}
