import { Package } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DashboardAPI } from '../api/endpoints';
import type { ExpenseSummary, InventoryResponse, SalesSummary, SalespersonResponse } from '../api/types';
import { AlertRow } from '../components/AlertRow';
import { ChangeChip } from '../components/ChangeChip';
import { ErrorBanner } from '../components/ErrorBanner';
import { MetricCard } from '../components/MetricCard';
import { MetricHero } from '../components/MetricHero';
import { RankRow } from '../components/RankRow';
import { SectionHeader } from '../components/SectionHeader';
import { C } from '../tokens';
import { errorMessage, fKWD, fNum } from '../utils/format';

type DashData = {
  sales: SalesSummary;
  expenses: ExpenseSummary;
  team: SalespersonResponse;
  stock: InventoryResponse;
};

function todayLabel(): string {
  return new Date().toLocaleDateString('en-KW', {
    weekday: 'long', day: 'numeric', month: 'long',
  });
}

export function DashboardScreen() {
  const [data, setData] = useState<DashData | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const [s, e, t, st] = await Promise.all([
        DashboardAPI.sales('today'),
        DashboardAPI.expenses('today'),
        DashboardAPI.salesperson('today'),
        DashboardAPI.inventory(5),
      ]);
      setData({ sales: s.data, expenses: e.data, team: t.data, stock: st.data });
    } catch (ex) {
      setErr(errorMessage(ex));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (!data && loading) {
    return (
      <SafeAreaView className="flex-1 bg-canvas items-center justify-center">
        <ActivityIndicator size="large" color={C.brand} />
      </SafeAreaView>
    );
  }

  const net = data ? data.sales.total_revenue - data.expenses.total_expenses : 0;
  const lowCount = data?.stock.low_stock ?? 0;
  const outCount = data?.stock.out_of_stock ?? 0;
  const alertCount = lowCount + outCount;

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={['bottom']}>
      <ScrollView
        contentContainerClassName="pb-6"
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={load} tintColor={C.brand} colors={[C.brand]} />
        }
      >
        {/* Header */}
        <View className="px-4 pt-4 pb-2">
          <Text className="text-caption text-ink-faint mb-0.5">{todayLabel()}</Text>
          <Text className="text-title font-semibold text-ink">Mohammadi Saree House</Text>
        </View>

        {err != null ? (
          <ErrorBanner message={err} onRetry={load} />
        ) : data != null ? (
          <>
            {/* Revenue hero */}
            <View className="bg-surface mx-4 mt-3 rounded-2xl border border-line overflow-hidden">
              <MetricHero
                label="Today's Revenue"
                value={fKWD(data.sales.total_revenue)}
                change={<ChangeChip value={data.sales.vs_previous.revenue_change_pct} />}
              />
              <View className="h-px bg-line mx-4" />
              <View className="flex-row px-4 py-3 gap-4">
                <View className="flex-1">
                  <Text className="text-micro text-ink-faint uppercase tracking-widest mb-0.5">Orders</Text>
                  <Text className="text-heading font-bold text-ink">{fNum(data.sales.order_count)}</Text>
                </View>
                <View className="flex-1">
                  <Text className="text-micro text-ink-faint uppercase tracking-widest mb-0.5">Avg Order</Text>
                  <Text className="text-heading font-bold text-ink">{fKWD(data.sales.avg_order_value)}</Text>
                </View>
              </View>
            </View>

            {/* Expenses + Net row */}
            <View className="flex-row mx-3 mt-3">
              <MetricCard
                label="Expenses"
                value={fKWD(data.expenses.total_expenses)}
                sub={<ChangeChip value={data.expenses.vs_previous.expense_change_pct} invert />}
              />
              <MetricCard
                label="Net Cash"
                value={fKWD(net)}
                accent={net >= 0}
              />
            </View>

            {/* Team */}
            {data.team.salespeople.length > 0 && (
              <View className="bg-surface mx-4 mt-3 rounded-2xl border border-line overflow-hidden">
                <SectionHeader label="Team Today" />
                {data.team.salespeople.slice(0, 3).map((sp, i) => (
                  <RankRow
                    key={sp.user_id}
                    rank={i + 1}
                    name={sp.name}
                    value={fKWD(sp.total_revenue)}
                    meta={`${fNum(sp.order_count)} order${sp.order_count !== 1 ? 's' : ''}`}
                  />
                ))}
              </View>
            )}

            {/* Stock alert */}
            {alertCount > 0 && (
              <View className="mt-3">
                <AlertRow
                  variant={outCount > 0 ? 'down' : 'warn'}
                  message={
                    outCount > 0
                      ? `${outCount} item${outCount > 1 ? 's' : ''} out of stock, ${lowCount} low`
                      : `${lowCount} item${lowCount > 1 ? 's' : ''} running low on stock`
                  }
                />
              </View>
            )}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
