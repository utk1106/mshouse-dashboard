import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Period } from '../api/endpoints';
import { DashboardAPI } from '../api/endpoints';
import type {
  CustomerLedgerResponse,
  ExpenseSummary,
  InventoryResponse,
  PaymentSummary,
  SalesSummary,
  SalespersonResponse,
  VendorLedgerResponse,
} from '../api/types';
import { ChangeChip } from '../components/ChangeChip';
import { ErrorBanner } from '../components/ErrorBanner';
import { PeriodChips } from '../components/PeriodChips';
import { C } from '../tokens';
import { errorMessage, fKWD, fNum } from '../utils/format';

const METHOD_COLORS = [C.brand, C.gold, C.info, C.warn, C.down];

type DashData = {
  sales: SalesSummary;
  expenses: ExpenseSummary;
  team: SalespersonResponse;
  stock: InventoryResponse;
  payments: PaymentSummary;
  ar: CustomerLedgerResponse;
  ap: VendorLedgerResponse;
};

export function DashboardScreen({ navigation }: { navigation: any }) {
  const [period, setPeriod] = useState<Period>('today');
  const [data, setData] = useState<DashData | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async (p: Period) => {
    setLoading(true);
    setErr(null);
    try {
      const [s, e, t, st, pay, ar, ap] = await Promise.all([
        DashboardAPI.sales(p),
        DashboardAPI.expenses(p),
        DashboardAPI.salesperson(p),
        DashboardAPI.inventory(5),
        DashboardAPI.payments(p),
        DashboardAPI.customerLedger(),
        DashboardAPI.vendorLedger(),
      ]);
      setData({
        sales: s.data, expenses: e.data, team: t.data,
        stock: st.data, payments: pay.data, ar: ar.data, ap: ap.data,
      });
    } catch (ex) {
      setErr(errorMessage(ex));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(period); }, [period, load]);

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
  const totalRevenue = data?.sales.total_revenue ?? 1;

  const periodLabel: Record<Period, string> = {
    today: "Today's",
    yesterday: "Yesterday's",
    week: "This Week's",
    last_week: "Last Week's",
    month: "This Month's",
    last_month: "Last Month's",
  };

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={['bottom']}>
      <PeriodChips value={period} onChange={p => setPeriod(p)} />

      <ScrollView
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
            {/* ── Revenue ─────────────────────────────────── */}
            <View style={{ paddingHorizontal: 16, paddingTop: 20, paddingBottom: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <Text style={{ fontSize: 11, fontWeight: '600', color: C.inkFaint, letterSpacing: 1.2, textTransform: 'uppercase' }}>
                  {periodLabel[period]} Revenue
                </Text>
                <ChangeChip value={data.sales.vs_previous.revenue_change_pct} />
              </View>
              <Text style={{ fontSize: 42, fontWeight: '800', color: C.ink, letterSpacing: -1, fontVariant: ['tabular-nums'] }}>
                {fKWD(data.sales.total_revenue)}
              </Text>
              <Text style={{ fontSize: 14, color: C.inkFaint, marginTop: 2 }}>
                {fNum(data.sales.order_count)} order{data.sales.order_count !== 1 ? 's' : ''}
                {data.sales.avg_order_value > 0 ? `  ·  ${fKWD(data.sales.avg_order_value)} avg` : ''}
              </Text>
            </View>

            {/* ── Payment method bars ──────────────────────── */}
            {data.payments.methods.length > 0 && (
              <View style={{ paddingHorizontal: 16, marginTop: 16, gap: 10 }}>
                {data.payments.methods.map((m, i) => {
                  const barPct = totalRevenue > 0 ? Math.min((m.amount / totalRevenue) * 100, 100) : 0;
                  const color = METHOD_COLORS[i % METHOD_COLORS.length]!;
                  return (
                    <View key={m.method_id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <Text style={{ fontSize: 13, color: C.inkMuted, width: 52 }} numberOfLines={1}>
                        {m.method_name}
                      </Text>
                      <View style={{ flex: 1, height: 6, backgroundColor: C.lineSubtle, borderRadius: 3, overflow: 'hidden' }}>
                        <View style={{ height: 6, width: `${barPct}%`, backgroundColor: color, borderRadius: 3 }} />
                      </View>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: C.ink, width: 72, textAlign: 'right', fontVariant: ['tabular-nums'] }}>
                        {fKWD(m.amount)}
                      </Text>
                    </View>
                  );
                })}
              </View>
            )}

            {/* ── Expenses + Net Cash ──────────────────────── */}
            <View style={{ flexDirection: 'row', marginHorizontal: 12, marginTop: 20, gap: 8 }}>
              {/* Expenses */}
              <View style={{ flex: 1, backgroundColor: '#FAECEA', borderRadius: 20, padding: 16 }}>
                <Text style={{ fontSize: 11, fontWeight: '600', color: C.inkFaint, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 6 }}>
                  Expenses
                </Text>
                <Text style={{ fontSize: 24, fontWeight: '800', color: C.ink, fontVariant: ['tabular-nums'] }} numberOfLines={1} adjustsFontSizeToFit>
                  {fKWD(data.expenses.total_expenses)}
                </Text>
                <View style={{ marginTop: 6 }}>
                  <ChangeChip value={data.expenses.vs_previous.expense_change_pct} invert />
                </View>
              </View>
              {/* Net Cash */}
              <View style={{ flex: 1, backgroundColor: net >= 0 ? '#EBF4EF' : '#FAECEA', borderRadius: 20, padding: 16 }}>
                <Text style={{ fontSize: 11, fontWeight: '600', color: C.inkFaint, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 6 }}>
                  Net Cash
                </Text>
                <Text style={{ fontSize: 24, fontWeight: '800', color: net >= 0 ? C.up : C.down, fontVariant: ['tabular-nums'] }} numberOfLines={1} adjustsFontSizeToFit>
                  {net >= 0 ? '+' : ''}{fKWD(net)}
                </Text>
                <View style={{ marginTop: 6 }}>
                  <ChangeChip value={data.sales.vs_previous.revenue_change_pct} />
                </View>
              </View>
            </View>

            {/* ── Team ────────────────────────────────────── */}
            <View style={{ marginHorizontal: 16, marginTop: 24 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <Text style={{ fontSize: 11, fontWeight: '600', color: C.inkFaint, letterSpacing: 1.2, textTransform: 'uppercase' }}>
                  Team {period === 'today' ? 'Today' : period === 'yesterday' ? 'Yesterday' : 'Performance'}
                </Text>
                <TouchableOpacity
                  onPress={() => navigation.getParent()?.navigate('TeamTab')}
                  hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}
                >
                  <Text style={{ fontSize: 13, fontWeight: '600', color: C.brand }}>See all</Text>
                </TouchableOpacity>
              </View>

              {data.team.salespeople.length > 0 ? (
                <View style={{ backgroundColor: C.surface, borderRadius: 20, borderWidth: 1, borderColor: C.line, overflow: 'hidden' }}>
                  {data.team.salespeople.slice(0, 3).map((sp, i) => (
                    <View
                      key={sp.user_id}
                      style={{
                        flexDirection: 'row', alignItems: 'center',
                        paddingHorizontal: 16, paddingVertical: 14,
                        borderBottomWidth: i < 2 ? 1 : 0, borderBottomColor: C.lineSubtle,
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: C.inkFaint, width: 20, textAlign: 'center' }}>{i + 1}</Text>
                      <Text style={{ flex: 1, fontSize: 16, color: C.ink, marginLeft: 12 }} numberOfLines={1}>{sp.name}</Text>
                      <Text style={{ fontSize: 14, fontWeight: '600', color: C.ink, fontVariant: ['tabular-nums'] }}>
                        {fKWD(sp.total_revenue)}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : (
                <View style={{ backgroundColor: C.surface, borderRadius: 20, borderWidth: 1, borderColor: C.line, padding: 16 }}>
                  <Text style={{ fontSize: 14, color: C.inkFaint }}>No sales recorded for this period.</Text>
                </View>
              )}
            </View>

            {/* ── Stock alert ──────────────────────────────── */}
            {(outCount > 0 || lowCount > 0) && (
              <TouchableOpacity
                onPress={() => navigation.getParent()?.navigate('StockTab')}
                activeOpacity={0.7}
                style={{
                  marginHorizontal: 16, marginTop: 12,
                  flexDirection: 'row', alignItems: 'center',
                  backgroundColor: C.warnBg, borderRadius: 14,
                  paddingHorizontal: 14, paddingVertical: 12,
                }}
              >
                <Text style={{ fontSize: 16, marginRight: 8 }}>⚠️</Text>
                <Text style={{ flex: 1, fontSize: 13, color: C.ink }}>
                  {outCount > 0
                    ? `${outCount} out of stock, ${lowCount} low: ${data.stock.items.filter(i => i.is_out_of_stock || i.is_low_stock).slice(0, 2).map(i => i.product_name).join(', ')}…`
                    : `${lowCount} low stock: ${data.stock.items.filter(i => i.is_low_stock).slice(0, 2).map(i => i.product_name).join(', ')}…`}
                </Text>
                <Text style={{ fontSize: 16, color: C.inkFaint }}>›</Text>
              </TouchableOpacity>
            )}

            {/* ── Receivables / Payables ───────────────────── */}
            <View style={{ flexDirection: 'row', marginHorizontal: 16, marginTop: 20, paddingTop: 16, borderTopWidth: 1, borderTopColor: C.line }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 11, fontWeight: '600', color: C.inkFaint, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 4 }}>
                  Receivables
                </Text>
                <Text style={{ fontSize: 20, fontWeight: '800', color: C.ink, fontVariant: ['tabular-nums'] }}>
                  {fKWD(data.ar.total_receivable)}
                </Text>
                {data.ar.total_overdue > 0 && (
                  <Text style={{ fontSize: 11, color: C.down, marginTop: 2 }}>{fKWD(data.ar.total_overdue)} overdue</Text>
                )}
              </View>
              <View style={{ flex: 1, alignItems: 'flex-end' }}>
                <Text style={{ fontSize: 11, fontWeight: '600', color: C.inkFaint, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 4 }}>
                  Payables
                </Text>
                <Text style={{ fontSize: 20, fontWeight: '800', color: C.ink, fontVariant: ['tabular-nums'] }}>
                  {fKWD(data.ap.total_payable)}
                </Text>
                {data.ap.total_overdue > 0 && (
                  <Text style={{ fontSize: 11, color: C.down, marginTop: 2 }}>{fKWD(data.ap.total_overdue)} overdue</Text>
                )}
              </View>
            </View>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
