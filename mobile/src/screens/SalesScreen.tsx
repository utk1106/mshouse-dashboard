import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Period } from '../api/endpoints';
import { DashboardAPI } from '../api/endpoints';
import type { SalesSummary, TopProductsResponse } from '../api/types';
import { ChangeChip } from '../components/ChangeChip';
import { ErrorBanner } from '../components/ErrorBanner';
import { PeriodChips } from '../components/PeriodChips';
import { C } from '../tokens';
import { errorMessage, fDate, fKWD } from '../utils/format';

const PERIOD_LABEL: Record<Period, string> = {
  today: "Today's Revenue",
  yesterday: "Yesterday's Revenue",
  week: 'This Week Revenue',
  last_week: 'Last Week Revenue',
  month: 'This Month Revenue',
  last_month: 'Last Month Revenue',
};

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
    <SafeAreaView style={{ flex: 1, backgroundColor: C.canvas }} edges={['bottom']}>
      <PeriodChips value={period} onChange={p => { setPeriod(p); }} />

      {!sales && loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color={C.brand} />
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 32 }}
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
              {/* Revenue hero — on canvas like Dashboard */}
              <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <Text style={{ fontSize: 11, fontWeight: '600', color: C.inkFaint, letterSpacing: 1, textTransform: 'uppercase' }}>
                    {PERIOD_LABEL[period]}
                  </Text>
                  <ChangeChip value={sales.vs_previous.revenue_change_pct} />
                </View>
                <Text style={{ fontSize: 36, fontWeight: '700', color: C.ink, fontVariant: ['tabular-nums'], lineHeight: 42 }}>
                  {fKWD(sales.total_revenue)}
                </Text>
                <Text style={{ fontSize: 13, color: C.inkFaint, marginTop: 4 }}>
                  {sales.order_count} orders · {fKWD(sales.avg_order_value)} avg
                </Text>
                <Text style={{ fontSize: 11, color: C.inkFaint, marginTop: 2 }}>
                  {fDate(sales.date_from)} — {fDate(sales.date_to)}
                </Text>
              </View>

              {/* Orders + Avg Order tinted cards */}
              <View style={{ flexDirection: 'row', marginHorizontal: 16, gap: 10, marginBottom: 16 }}>
                <View style={{ flex: 1, backgroundColor: C.brandSubtle, borderRadius: 16, padding: 14 }}>
                  <Text style={{ fontSize: 11, fontWeight: '600', color: C.brandMuted, letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 6 }}>
                    ORDERS
                  </Text>
                  <Text style={{ fontSize: 28, fontWeight: '700', color: C.brand, fontVariant: ['tabular-nums'] }}>
                    {sales.order_count}
                  </Text>
                  <View style={{ marginTop: 4 }}>
                    <ChangeChip value={sales.vs_previous.order_count_change_pct} />
                  </View>
                </View>
                <View style={{ flex: 1, backgroundColor: C.goldSubtle, borderRadius: 16, padding: 14 }}>
                  <Text style={{ fontSize: 11, fontWeight: '600', color: C.gold, letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 6 }}>
                    AVG ORDER
                  </Text>
                  <Text style={{ fontSize: 28, fontWeight: '700', color: C.ink, fontVariant: ['tabular-nums'] }} numberOfLines={1} adjustsFontSizeToFit>
                    {fKWD(sales.avg_order_value)}
                  </Text>
                </View>
              </View>

              {/* Top Products */}
              {products != null && products.products.length > 0 && (
                <View style={{ backgroundColor: C.surface, marginHorizontal: 16, borderRadius: 16, borderWidth: 1, borderColor: C.line, overflow: 'hidden' }}>
                  <View style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: C.lineSubtle }}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: C.inkFaint, letterSpacing: 1, textTransform: 'uppercase' }}>
                      TOP PRODUCTS
                    </Text>
                  </View>
                  {products.products.map((p, i) => (
                    <View
                      key={p.product_id}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        paddingHorizontal: 16,
                        paddingVertical: 12,
                        borderBottomWidth: i < products.products.length - 1 ? 1 : 0,
                        borderBottomColor: C.lineSubtle,
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '700', color: C.inkFaint, width: 20, textAlign: 'center', marginRight: 12 }}>
                        {i + 1}
                      </Text>
                      <View style={{ flex: 1, marginRight: 12 }}>
                        <Text style={{ fontSize: 13, color: C.ink, marginBottom: 6 }} numberOfLines={1}>
                          {p.product_name}
                        </Text>
                        <View style={{ height: 4, backgroundColor: C.lineSubtle, borderRadius: 2, overflow: 'hidden' }}>
                          <View style={{ height: 4, backgroundColor: C.brand, borderRadius: 2, width: `${Math.min(p.revenue_pct, 100)}%` }} />
                        </View>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={{ fontSize: 13, fontWeight: '600', color: C.ink, fontVariant: ['tabular-nums'] }}>
                          {fKWD(p.revenue)}
                        </Text>
                        <Text style={{ fontSize: 11, color: C.inkFaint, marginTop: 2 }}>
                          {p.revenue_pct.toFixed(1)}%
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}

              {products != null && products.products.length === 0 && (
                <View style={{ alignItems: 'center', paddingVertical: 32 }}>
                  <Text style={{ fontSize: 15, color: C.inkFaint }}>No sales this period</Text>
                </View>
              )}
            </>
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
