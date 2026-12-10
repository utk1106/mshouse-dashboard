import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Period } from '../api/endpoints';
import { DashboardAPI } from '../api/endpoints';
import type { PaymentMethod, PaymentSummary } from '../api/types';
import { ErrorBanner } from '../components/ErrorBanner';
import { PeriodChips } from '../components/PeriodChips';
import { C } from '../tokens';
import { errorMessage, fDate, fKWD, fNum } from '../utils/format';

const METHOD_COLORS = [C.brand, C.gold, C.info, C.warn, C.down];
const METHOD_BG = [C.brandSubtle, C.goldSubtle, C.infoBg, C.warnBg, C.downBg];

const PERIOD_LABEL: Record<Period, string> = {
  today: "Today's Collections",
  yesterday: "Yesterday's Collections",
  week: 'This Week Collections',
  last_week: 'Last Week Collections',
  month: 'This Month Collections',
  last_month: 'Last Month Collections',
};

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
              {/* Collections hero — on canvas */}
              <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16 }}>
                <Text style={{ fontSize: 11, fontWeight: '600', color: C.inkFaint, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 4 }}>
                  {PERIOD_LABEL[period]}
                </Text>
                <Text style={{ fontSize: 36, fontWeight: '700', color: C.ink, fontVariant: ['tabular-nums'], lineHeight: 42 }}>
                  {fKWD(data.total_collected)}
                </Text>
                <Text style={{ fontSize: 13, color: C.inkFaint, marginTop: 4 }}>
                  {data.methods.reduce((s, m) => s + m.count, 0)} transactions
                </Text>
                <Text style={{ fontSize: 11, color: C.inkFaint, marginTop: 2 }}>
                  {fDate(data.date_from)} — {fDate(data.date_to)}
                </Text>
              </View>

              {/* Payment method bars — same style as Dashboard */}
              {data.methods.length > 0 && (
                <View style={{ marginHorizontal: 20, marginBottom: 16 }}>
                  {data.methods.map((m, i) => (
                    <View key={m.method_id} style={{ marginBottom: i < data.methods.length - 1 ? 10 : 0 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: METHOD_COLORS[i % METHOD_COLORS.length] }} />
                          <Text style={{ fontSize: 13, color: C.inkMuted }}>{m.method_name}</Text>
                        </View>
                        <Text style={{ fontSize: 13, fontWeight: '600', color: C.ink, fontVariant: ['tabular-nums'] }}>
                          {fKWD(m.amount)}
                        </Text>
                      </View>
                      <View style={{ height: 6, backgroundColor: C.lineSubtle, borderRadius: 3, overflow: 'hidden' }}>
                        <View
                          style={{
                            height: 6,
                            backgroundColor: METHOD_COLORS[i % METHOD_COLORS.length],
                            borderRadius: 3,
                            width: `${Math.min(m.pct, 100)}%`,
                          }}
                        />
                      </View>
                      <Text style={{ fontSize: 11, color: C.inkFaint, marginTop: 3 }}>
                        {fNum(m.count)} txn · {m.pct.toFixed(1)}%
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              {/* Per-method breakdown cards */}
              {data.methods.length > 0 && (
                <View style={{ backgroundColor: C.surface, marginHorizontal: 16, borderRadius: 16, borderWidth: 1, borderColor: C.line, overflow: 'hidden' }}>
                  <View style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: C.lineSubtle }}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: C.inkFaint, letterSpacing: 1, textTransform: 'uppercase' }}>
                      BREAKDOWN
                    </Text>
                  </View>
                  {data.methods.map((m, i) => (
                    <MethodRow key={m.method_id} method={m} index={i} color={METHOD_COLORS[i % METHOD_COLORS.length]!} bg={METHOD_BG[i % METHOD_BG.length]!} isLast={i === data.methods.length - 1} />
                  ))}
                </View>
              )}

              {data.methods.length === 0 && !loading && (
                <View style={{ alignItems: 'center', paddingVertical: 32 }}>
                  <Text style={{ fontSize: 15, color: C.inkFaint }}>No payments recorded this period</Text>
                </View>
              )}
            </>
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function MethodRow({ method, index, color, bg, isLast }: { method: PaymentMethod; index: number; color: string; bg: string; isLast: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: isLast ? 0 : 1, borderBottomColor: C.lineSubtle }}>
      <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
        <Text style={{ fontSize: 13, fontWeight: '700', color }}>{index + 1}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 13, color: C.ink, marginBottom: 1 }} numberOfLines={1}>{method.method_name}</Text>
        <Text style={{ fontSize: 11, color: C.inkFaint }}>{fNum(method.count)} transactions</Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={{ fontSize: 15, fontWeight: '700', color: C.ink, fontVariant: ['tabular-nums'] }}>{fKWD(method.amount)}</Text>
        <Text style={{ fontSize: 11, color: C.inkFaint }}>{method.pct.toFixed(1)}%</Text>
      </View>
    </View>
  );
}
