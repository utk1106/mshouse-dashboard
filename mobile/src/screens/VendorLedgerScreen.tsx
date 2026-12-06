import { AlertTriangle } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DashboardAPI } from '../api/endpoints';
import type { VendorBalance, VendorLedgerResponse } from '../api/types';
import { ErrorBanner } from '../components/ErrorBanner';
import { MetricCard } from '../components/MetricCard';
import { SearchBar } from '../components/SearchBar';
import { SectionHeader } from '../components/SectionHeader';
import { C } from '../tokens';
import { errorMessage, fKWD, fNum } from '../utils/format';

export function VendorLedgerScreen() {
  const [data, setData] = useState<VendorLedgerResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const { data: res } = await DashboardAPI.vendorLedger();
      setData(res);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const q = search.toLowerCase().trim();
  const filtered = data?.vendors.filter(v => !q || v.partner_name.toLowerCase().includes(q)) ?? [];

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
              <MetricCard label="Total Payable" value={fKWD(data.total_payable)} />
              <MetricCard label="Overdue" value={fKWD(data.total_overdue)} />
            </View>
          )}

          <SearchBar value={search} onChange={setSearch} placeholder="Search vendor…" />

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
                {q ? 'No matching vendors.' : 'No outstanding payables.'}
              </Text>
            ) : (
              <View className="bg-surface rounded-2xl border border-line overflow-hidden">
                <SectionHeader label={`${fNum(data?.vendor_count ?? 0)} open accounts`} />
                {filtered.map((v, i) => (
                  <VendorRow key={v.partner_id} vendor={v} last={i === filtered.length - 1} />
                ))}
              </View>
            )}
          </ScrollView>
        </>
      )}
    </SafeAreaView>
  );
}

function VendorRow({ vendor, last }: { vendor: VendorBalance; last: boolean }) {
  return (
    <View className={`flex-row items-center px-4 py-3 ${last ? '' : 'border-b border-line-subtle'}`}>
      <View className="flex-1 mr-3">
        <View className="flex-row items-center gap-1.5">
          {vendor.has_overdue && (
            <AlertTriangle size={12} color={C.down} strokeWidth={2} />
          )}
          <Text className="text-label text-ink flex-1" numberOfLines={1}>{vendor.partner_name}</Text>
        </View>
        <Text className="text-caption text-ink-faint mt-0.5">
          {fNum(vendor.bill_count)} bill{vendor.bill_count !== 1 ? 's' : ''}
          {vendor.has_overdue ? ' · overdue' : ''}
        </Text>
      </View>
      <Text
        className={`text-label font-semibold ${vendor.has_overdue ? 'text-down' : 'text-ink'}`}
        style={{ fontVariant: ['tabular-nums'] }}
      >
        {fKWD(vendor.amount_due)}
      </Text>
    </View>
  );
}
