import { AlertTriangle } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DashboardAPI } from '../api/endpoints';
import type { CustomerBalance, CustomerLedgerResponse } from '../api/types';
import { ErrorBanner } from '../components/ErrorBanner';
import { MetricCard } from '../components/MetricCard';
import { SearchBar } from '../components/SearchBar';
import { SectionHeader } from '../components/SectionHeader';
import { C } from '../tokens';
import { errorMessage, fKWD, fNum } from '../utils/format';

export function CustomerLedgerScreen() {
  const [data, setData] = useState<CustomerLedgerResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const { data: res } = await DashboardAPI.customerLedger();
      setData(res);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const q = search.toLowerCase().trim();
  const filtered = data?.customers.filter(c => !q || c.partner_name.toLowerCase().includes(q)) ?? [];

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={['bottom']}>
      {!data && loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={C.brand} />
        </View>
      ) : (
        <>
          {/* Summary */}
          {data != null && (
            <View className="flex-row mx-3 pt-3 pb-1">
              <MetricCard label="Total Receivable" value={fKWD(data.total_receivable)} accent />
              <MetricCard label="Overdue" value={fKWD(data.total_overdue)} />
            </View>
          )}

          <SearchBar value={search} onChange={setSearch} placeholder="Search customer…" />

          <ScrollView
            contentContainerClassName="px-4 pb-6"
            refreshControl={
              <RefreshControl refreshing={loading} onRefresh={load} tintColor={C.brand} colors={[C.brand]} />
            }
          >
            {err != null ? (
              <ErrorBanner message={err} onRetry={load} />
            ) : filtered.length === 0 ? (
              <Text className="text-body text-ink-muted text-center mt-12">
                {q ? 'No matching customers.' : 'No open receivables.'}
              </Text>
            ) : (
              <View className="bg-surface rounded-2xl border border-line overflow-hidden">
                <SectionHeader label={`${fNum(data?.customer_count ?? 0)} open accounts`} />
                {filtered.map((c, i) => (
                  <CustomerRow key={c.partner_id} customer={c} last={i === filtered.length - 1} />
                ))}
              </View>
            )}
          </ScrollView>
        </>
      )}
    </SafeAreaView>
  );
}

function CustomerRow({ customer, last }: { customer: CustomerBalance; last: boolean }) {
  return (
    <View className={`flex-row items-center px-4 py-3 ${last ? '' : 'border-b border-line-subtle'}`}>
      <View className="flex-1 mr-3">
        <View className="flex-row items-center gap-1.5">
          {customer.has_overdue && (
            <AlertTriangle size={12} color={C.down} strokeWidth={2} />
          )}
          <Text className="text-label text-ink flex-1" numberOfLines={1}>{customer.partner_name}</Text>
        </View>
        <Text className="text-caption text-ink-faint mt-0.5">
          {fNum(customer.invoice_count)} invoice{customer.invoice_count !== 1 ? 's' : ''}
          {customer.has_overdue ? ' · overdue' : ''}
        </Text>
      </View>
      <Text
        className={`text-label font-semibold ${customer.has_overdue ? 'text-down' : 'text-ink'}`}
        style={{ fontVariant: ['tabular-nums'] }}
      >
        {fKWD(customer.amount_due)}
      </Text>
    </View>
  );
}
