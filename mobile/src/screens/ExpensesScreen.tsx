import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Period } from '../api/endpoints';
import { DashboardAPI } from '../api/endpoints';
import type { ExpenseSummary, ExpenseVendor } from '../api/types';
import { ChangeChip } from '../components/ChangeChip';
import { ErrorBanner } from '../components/ErrorBanner';
import { PeriodChips } from '../components/PeriodChips';
import { C } from '../tokens';
import { errorMessage, fDate, fKWD, fNum } from '../utils/format';

const PERIOD_LABEL: Record<Period, string> = {
  today: "Today's Expenses",
  yesterday: "Yesterday's Expenses",
  week: 'This Week Expenses',
  last_week: 'Last Week Expenses',
  month: 'This Month Expenses',
  last_month: 'Last Month Expenses',
};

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
    <SafeAreaView style={{ flex: 1, backgroundColor: C.canvas }} edges={['bottom']}>
      <PeriodChips value={period} onChange={p => setPeriod(p)} />

      {!data && loading ? (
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
          ) : data != null ? (
            <>
              {/* Expenses hero — on canvas */}
              <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <Text style={{ fontSize: 11, fontWeight: '600', color: C.inkFaint, letterSpacing: 1, textTransform: 'uppercase' }}>
                    {PERIOD_LABEL[period]}
                  </Text>
                  <ChangeChip value={data.vs_previous.expense_change_pct} invert />
                </View>
                <Text style={{ fontSize: 36, fontWeight: '700', color: C.ink, fontVariant: ['tabular-nums'], lineHeight: 42 }}>
                  {fKWD(data.total_expenses)}
                </Text>
                <Text style={{ fontSize: 13, color: C.inkFaint, marginTop: 4 }}>
                  {data.bill_count} vendor bill{data.bill_count !== 1 ? 's' : ''}
                </Text>
                <Text style={{ fontSize: 11, color: C.inkFaint, marginTop: 2 }}>
                  {fDate(data.date_from)} — {fDate(data.date_to)}
                </Text>
              </View>

              {/* Bills + Avg Bill tinted cards */}
              <View style={{ flexDirection: 'row', marginHorizontal: 16, gap: 10, marginBottom: 16 }}>
                <View style={{ flex: 1, backgroundColor: C.downBg, borderRadius: 16, padding: 14 }}>
                  <Text style={{ fontSize: 11, fontWeight: '600', color: C.down, letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 6 }}>
                    VENDOR BILLS
                  </Text>
                  <Text style={{ fontSize: 28, fontWeight: '700', color: C.ink, fontVariant: ['tabular-nums'] }}>
                    {fNum(data.bill_count)}
                  </Text>
                  <View style={{ marginTop: 4 }}>
                    <ChangeChip value={data.vs_previous.bill_count_change_pct} invert />
                  </View>
                </View>
                <View style={{ flex: 1, backgroundColor: C.warnBg, borderRadius: 16, padding: 14 }}>
                  <Text style={{ fontSize: 11, fontWeight: '600', color: C.warn, letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 6 }}>
                    AVG BILL
                  </Text>
                  <Text style={{ fontSize: 28, fontWeight: '700', color: C.ink, fontVariant: ['tabular-nums'] }} numberOfLines={1} adjustsFontSizeToFit>
                    {data.bill_count > 0 ? fKWD(data.total_expenses / data.bill_count) : '—'}
                  </Text>
                </View>
              </View>

              {/* Top Vendors */}
              {data.top_vendors.length > 0 && (
                <View style={{ backgroundColor: C.surface, marginHorizontal: 16, borderRadius: 16, borderWidth: 1, borderColor: C.line, overflow: 'hidden' }}>
                  <View style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: C.lineSubtle }}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: C.inkFaint, letterSpacing: 1, textTransform: 'uppercase' }}>
                      TOP VENDORS
                    </Text>
                  </View>
                  {data.top_vendors.map((v, i) => (
                    <VendorRow key={v.vendor_id} vendor={v} index={i} isLast={i === data.top_vendors.length - 1} />
                  ))}
                </View>
              )}

              {data.top_vendors.length === 0 && !loading && (
                <View style={{ alignItems: 'center', paddingVertical: 32 }}>
                  <Text style={{ fontSize: 15, color: C.inkFaint }}>No expenses this period</Text>
                </View>
              )}
            </>
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function VendorRow({ vendor, index, isLast }: { vendor: ExpenseVendor; index: number; isLast: boolean }) {
  return (
    <View style={{ paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: isLast ? 0 : 1, borderBottomColor: C.lineSubtle }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
        <Text style={{ fontSize: 11, fontWeight: '700', color: C.inkFaint, width: 20, textAlign: 'center', marginRight: 12 }}>{index + 1}</Text>
        <Text style={{ flex: 1, fontSize: 13, color: C.ink }} numberOfLines={1}>{vendor.vendor_name}</Text>
        <Text style={{ fontSize: 13, fontWeight: '600', color: C.ink, fontVariant: ['tabular-nums'] }}>
          {fKWD(vendor.total)}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: 32, gap: 8 }}>
        <View style={{ flex: 1, height: 4, backgroundColor: C.lineSubtle, borderRadius: 2, overflow: 'hidden' }}>
          <View style={{ height: 4, backgroundColor: C.warn, borderRadius: 2, width: `${Math.min(vendor.pct, 100)}%` }} />
        </View>
        <Text style={{ fontSize: 11, color: C.inkFaint }}>
          {fNum(vendor.bill_count)} bill{vendor.bill_count !== 1 ? 's' : ''} · {vendor.pct}%
        </Text>
      </View>
    </View>
  );
}
