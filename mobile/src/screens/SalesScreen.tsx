import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Period } from '../api/endpoints';
import { DashboardAPI } from '../api/endpoints';
import type { SalesSummary, TopProductsResponse } from '../api/types';
import { ChangeChip } from '../components/ChangeChip';
import { ErrorBanner } from '../components/ErrorBanner';
import { MetricCard } from '../components/MetricCard';
import { MetricHero } from '../components/MetricHero';
import { PeriodChips } from '../components/PeriodChips';
import { SectionHeader } from '../components/SectionHeader';
import { C } from '../tokens';
import { errorMessage, fDate, fKWD } from '../utils/format';

export function SalesScreen() {
  const [period, setPeriod] = useState<Period>('today');
  const [sales, setSales] = useState<SalesSummary | null>(null);
  const [products, setProducts] = useState<TopProductsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async (p: Period) => {
    setLoading(true);
    setErr(null);
    try {
      const [sRes, pRes] = await Promise.all([
        DashboardAPI.sales(p),
        DashboardAPI.topProducts(p, 10),
      ]);
      setSales(sRes.data);
      setProducts(pRes.data);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(period); }, [period, load]);

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={['bottom']}>
      <PeriodChips value={period} onChange={p => { setPeriod(p); }} />

      {sales != null && (
        <Text className="text-caption text-ink-faint text-center mb-1">
          {fDate(sales.date_from)} — {fDate(sales.date_to)}
        </Text>
      )}

      {!sales && loading ? (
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
          ) : sales != null ? (
            <>
              {/* Revenue hero */}
              <View className="bg-surface mx-4 mt-2 rounded-2xl border border-line overflow-hidden">
                <MetricHero
                  label="Total Revenue"
                  value={fKWD(sales.total_revenue)}
                  change={<ChangeChip value={sales.vs_previous.revenue_change_pct} />}
                />
              </View>

              {/* Orders + Avg */}
              <View className="flex-row mx-3 mt-3">
                <MetricCard
                  label="Orders"
                  value={String(sales.order_count)}
                  sub={<ChangeChip value={sales.vs_previous.order_count_change_pct} />}
                />
                <MetricCard
                  label="Avg Order"
                  value={fKWD(sales.avg_order_value)}
                />
              </View>

              {/* Top Products */}
              {products != null && products.products.length > 0 && (
                <View className="bg-surface mx-4 mt-3 rounded-2xl border border-line overflow-hidden">
                  <SectionHeader label="Top Products" />
                  {products.products.map((p, i) => (
                    <View
                      key={p.product_id}
                      className="flex-row items-center px-4 py-3 border-b border-line-subtle"
                    >
                      <Text className="text-micro font-bold text-ink-faint w-5 mr-3 text-center">
                        {i + 1}
                      </Text>
                      <View className="flex-1 mr-3">
                        <Text className="text-label text-ink mb-1.5" numberOfLines={1}>
                          {p.product_name}
                        </Text>
                        <View className="h-1 bg-line-subtle rounded-full overflow-hidden">
                          <View
                            className="h-1 bg-brand rounded-full"
                            style={{ width: `${Math.min(p.revenue_pct, 100)}%` }}
                          />
                        </View>
                      </View>
                      <View className="items-end">
                        <Text className="text-label font-semibold text-ink" style={{ fontVariant: ['tabular-nums'] }}>
                          {fKWD(p.revenue)}
                        </Text>
                        <Text className="text-caption text-ink-faint mt-0.5">
                          {p.revenue_pct.toFixed(1)}%
                        </Text>
                      </View>
                    </View>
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
