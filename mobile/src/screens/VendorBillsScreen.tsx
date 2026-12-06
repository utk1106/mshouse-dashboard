import { AlertTriangle } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Period } from '../api/endpoints';
import { DashboardAPI } from '../api/endpoints';
import type { VendorBill, VendorBillsResponse } from '../api/types';
import { ErrorBanner } from '../components/ErrorBanner';
import { MetricCard } from '../components/MetricCard';
import { MetricHero } from '../components/MetricHero';
import { PeriodChips } from '../components/PeriodChips';
import { SectionHeader } from '../components/SectionHeader';
import { StatusBadge } from '../components/StatusBadge';
import { C } from '../tokens';
import { errorMessage, fDate, fKWD, fNum } from '../utils/format';

type BillStatus = 'paid' | 'partial' | 'unpaid';

function billStatus(b: VendorBill): BillStatus {
  if (b.payment_state === 'paid' || b.payment_state === 'in_payment') return 'paid';
  if (b.payment_state === 'partial') return 'partial';
  return 'unpaid';
}

export function VendorBillsScreen() {
  const [period, setPeriod] = useState<Period>('month');
  const [data, setData] = useState<VendorBillsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async (p: Period) => {
    setLoading(true);
    setErr(null);
    try {
      const { data: res } = await DashboardAPI.vendorBills(p);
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
              {/* Summary */}
              <View className="bg-surface mx-4 mt-2 rounded-2xl border border-line overflow-hidden">
                <MetricHero label="Total Billed" value={fKWD(data.total_billed)} />
              </View>

              <View className="flex-row mx-3 mt-3">
                <MetricCard label="Bills" value={fNum(data.bill_count)} />
                <MetricCard
                  label="Unpaid"
                  value={fKWD(data.total_unpaid)}
                  accent={false}
                />
              </View>

              {/* Bills list */}
              {data.bills.length > 0 && (
                <View className="bg-surface mx-4 mt-3 rounded-2xl border border-line overflow-hidden">
                  <SectionHeader label="Bills" />
                  {data.bills.map((b, i) => (
                    <BillRow key={b.move_id} bill={b} last={i === data.bills.length - 1} />
                  ))}
                </View>
              )}

              {data.bills.length === 0 && !loading && (
                <Text className="text-body text-ink-muted text-center mt-12">
                  No bills for this period.
                </Text>
              )}
            </>
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function BillRow({ bill, last }: { bill: VendorBill; last: boolean }) {
  const status = billStatus(bill);
  return (
    <View className={`px-4 py-3 ${last ? '' : 'border-b border-line-subtle'}`}>
      <View className="flex-row items-start mb-1">
        <View className="flex-1 mr-2">
          <Text className="text-label text-ink" numberOfLines={1}>{bill.vendor_name}</Text>
          <Text className="text-caption text-ink-faint mt-0.5">
            {bill.name} · {fDate(bill.invoice_date)}
          </Text>
        </View>
        <View className="items-end gap-1">
          <Text className="text-label font-semibold text-ink" style={{ fontVariant: ['tabular-nums'] }}>
            {fKWD(bill.amount_total)}
          </Text>
          <StatusBadge status={status} />
        </View>
      </View>
      {bill.is_overdue && (
        <View className="flex-row items-center gap-1 mt-1">
          <AlertTriangle size={11} color={C.down} strokeWidth={2} />
          <Text className="text-micro text-down">
            Overdue · due {fDate(bill.due_date ?? '')}
          </Text>
        </View>
      )}
      {status === 'partial' && (
        <Text className="text-micro text-warn mt-1">
          Remaining: {fKWD(bill.amount_residual)}
        </Text>
      )}
    </View>
  );
}
