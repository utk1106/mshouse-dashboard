import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DashboardAPI } from '../api/endpoints';
import type { InventoryResponse, StockItem } from '../api/types';
import { ErrorBanner } from '../components/ErrorBanner';
import { SearchBar } from '../components/SearchBar';
import { StatusBadge } from '../components/StatusBadge';
import { C } from '../tokens';
import { errorMessage } from '../utils/format';

const LOW_STOCK_THRESHOLD = 5;

export function InventoryScreen() {
  const [data, setData] = useState<InventoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const { data: res } = await DashboardAPI.inventory(LOW_STOCK_THRESHOLD);
      setData(res);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const q = search.toLowerCase().trim();
  const filtered: StockItem[] = data?.items.filter(
    i => !q || i.product_name.toLowerCase().includes(q) || (i.internal_ref ?? '').toLowerCase().includes(q),
  ) ?? [];

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={['bottom']}>
      {/* Summary pills */}
      {data != null && (
        <View className="flex-row px-4 pt-4 pb-3 gap-3">
          <SummaryPill label="In Stock"     value={data.in_stock}     variant="up"   />
          <SummaryPill label="Low Stock"    value={data.low_stock}    variant="warn" />
          <SummaryPill label="Out of Stock" value={data.out_of_stock} variant="down" />
        </View>
      )}

      <SearchBar value={search} onChange={setSearch} placeholder="Search by name or SKU…" />

      {!data && loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={C.brand} />
        </View>
      ) : (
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
              {q ? 'No matching products.' : 'No products found.'}
            </Text>
          ) : (
            <View className="bg-surface rounded-2xl border border-line overflow-hidden">
              {filtered.map((item, i) => (
                <StockRow key={item.product_id} item={item} last={i === filtered.length - 1} />
              ))}
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function SummaryPill({ label, value, variant }: { label: string; value: number; variant: 'up' | 'warn' | 'down' }) {
  const styles = {
    up:   { bg: 'bg-up-bg',   text: 'text-up'   },
    warn: { bg: 'bg-warn-bg', text: 'text-warn' },
    down: { bg: 'bg-down-bg', text: 'text-down' },
  }[variant];

  return (
    <View className={`flex-1 items-center py-3 rounded-xl ${styles.bg}`}>
      <Text className={`text-title font-bold ${styles.text}`}>{value}</Text>
      <Text className={`text-micro font-semibold ${styles.text} mt-0.5`}>{label}</Text>
    </View>
  );
}

function StockRow({ item, last }: { item: StockItem; last: boolean }) {
  const status = item.is_out_of_stock ? 'out' : item.is_low_stock ? 'low' : 'in-stock';
  return (
    <View className={`flex-row items-center px-4 py-3 ${last ? '' : 'border-b border-line-subtle'}`}>
      <View className="flex-1 mr-3">
        {item.internal_ref != null && (
          <Text className="text-caption text-ink-faint mb-0.5">{item.internal_ref}</Text>
        )}
        <Text className="text-label text-ink" numberOfLines={2}>{item.product_name}</Text>
      </View>
      <View className="items-end gap-1">
        <Text className="text-heading font-bold text-ink" style={{ fontVariant: ['tabular-nums'] }}>
          {item.qty_available % 1 === 0
            ? item.qty_available.toFixed(0)
            : item.qty_available.toFixed(2)}
          {' '}
          <Text className="text-caption text-ink-faint font-normal">{item.uom}</Text>
        </Text>
        <StatusBadge status={status} />
      </View>
    </View>
  );
}
