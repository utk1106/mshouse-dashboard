import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Period } from '../api/endpoints';
import { DashboardAPI } from '../api/endpoints';
import type { TopProductsResponse } from '../api/types';
import { ErrorBanner } from '../components/ErrorBanner';
import { PeriodSelector } from '../components/PeriodSelector';
import { Colors, Spacing, Typography } from '../theme';
import { errorMessage, fDate, fKWD } from '../utils/format';

export function ProductsScreen() {
  const [period, setPeriod] = useState<Period>('today');
  const [data, setData] = useState<TopProductsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async (p: Period) => {
    setLoading(true);
    setErr(null);
    try {
      const { data: res } = await DashboardAPI.topProducts(p);
      setData(res);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(period); }, [period, load]);

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <PeriodSelector value={period} onChange={p => setPeriod(p)} />

      {data != null && (
        <Text style={styles.dateRange}>
          {fDate(data.date_from)} — {fDate(data.date_to)}
          {data.products.length > 0 && ` · Top ${data.products.length}`}
        </Text>
      )}

      {!data && loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          refreshControl={
            <RefreshControl
              refreshing={loading}
              onRefresh={() => load(period)}
              colors={[Colors.primary]}
              tintColor={Colors.primary}
            />
          }
        >
          {err != null ? (
            <ErrorBanner message={err} onRetry={() => load(period)} />
          ) : data?.products.length === 0 ? (
            <Text style={styles.empty}>No sales data for this period.</Text>
          ) : data != null ? (
            <View style={styles.list}>
              {data.products.map((p, i) => (
                <View key={p.product_id} style={styles.row}>
                  <Text style={styles.rank}>#{i + 1}</Text>
                  <View style={styles.info}>
                    <Text style={styles.name} numberOfLines={2}>
                      {p.product_name}
                    </Text>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          { width: `${Math.min(p.revenue_pct, 100)}%` },
                        ]}
                      />
                    </View>
                  </View>
                  <View style={styles.stats}>
                    <Text style={styles.revenue}>{fKWD(p.revenue, true)}</Text>
                    <Text style={styles.sub}>
                      {p.quantity_sold % 1 === 0
                        ? p.quantity_sold.toFixed(0)
                        : p.quantity_sold.toFixed(1)}{' '}
                      units · {p.revenue_pct.toFixed(1)}%
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  dateRange: {
    ...Typography.caption1,
    color: Colors.textSecondary,
    textAlign: 'center',
    paddingBottom: Spacing.sm,
  },
  scroll: { padding: Spacing.md, paddingTop: 0 },
  empty: {
    ...Typography.subhead,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: 48,
  },
  list: { gap: Spacing.sm },
  row: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
  },
  rank: {
    ...Typography.title3,
    color: Colors.textDisabled,
    width: 32,
    textAlign: 'center',
  },
  info: { flex: 1, marginHorizontal: Spacing.sm },
  name: { ...Typography.subhead, color: Colors.textPrimary, fontWeight: '500', marginBottom: 6 },
  barTrack: {
    height: 4,
    backgroundColor: Colors.separator,
    borderRadius: 2,
    overflow: 'hidden',
  },
  barFill: { height: '100%', backgroundColor: Colors.primary, borderRadius: 2 },
  stats: { alignItems: 'flex-end' },
  revenue: { fontSize: 13, fontWeight: '600', color: Colors.textPrimary },
  sub: { ...Typography.caption2, color: Colors.textSecondary, marginTop: 2 },
});
