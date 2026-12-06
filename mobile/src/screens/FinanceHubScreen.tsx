import {
  ArrowRight,
  BarChart2,
  BookOpen,
  CreditCard,
  FileText,
  TrendingDown,
} from 'lucide-react-native';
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
import { DashboardAPI } from '../api/endpoints';
import type { CustomerLedgerResponse, ExpenseSummary, VendorLedgerResponse } from '../api/types';
import { ErrorBanner } from '../components/ErrorBanner';
import { C } from '../tokens';
import { errorMessage, fKWD } from '../utils/format';

type Nav = { navigate: (screen: string) => void };

type HubData = {
  expenses: ExpenseSummary;
  ar: CustomerLedgerResponse;
  ap: VendorLedgerResponse;
};

export function FinanceHubScreen({ navigation }: { navigation: Nav }) {
  const [data, setData] = useState<HubData | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const [eRes, arRes, apRes] = await Promise.all([
        DashboardAPI.expenses('month'),
        DashboardAPI.customerLedger(),
        DashboardAPI.vendorLedger(),
      ]);
      setData({ expenses: eRes.data, ar: arRes.data, ap: apRes.data });
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={['bottom']}>
      {!data && loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={C.brand} />
        </View>
      ) : (
        <ScrollView
          contentContainerClassName="px-4 pb-8 pt-2"
          refreshControl={
            <RefreshControl refreshing={loading} onRefresh={load} tintColor={C.brand} colors={[C.brand]} />
          }
        >
          {err != null && <ErrorBanner message={err} onRetry={load} />}

          {/* AR / AP Summary row */}
          {data != null && (
            <View className="flex-row gap-3 mb-4">
              <SummaryTile
                label="Receivable"
                value={fKWD(data.ar.total_receivable)}
                sub={data.ar.total_overdue > 0 ? `${fKWD(data.ar.total_overdue)} overdue` : undefined}
                subVariant="warn"
                onPress={() => navigation.navigate('CustomerLedger')}
              />
              <SummaryTile
                label="Payable"
                value={fKWD(data.ap.total_payable)}
                sub={data.ap.total_overdue > 0 ? `${fKWD(data.ap.total_overdue)} overdue` : undefined}
                subVariant="down"
                onPress={() => navigation.navigate('VendorLedger')}
              />
            </View>
          )}

          {/* Navigation cards */}
          <View className="bg-surface rounded-2xl border border-line overflow-hidden">
            <NavRow
              icon={<TrendingDown size={18} color={C.brand} strokeWidth={1.75} />}
              label="Expenses"
              sub={data ? `This month · ${fKWD(data.expenses.total_expenses)}` : 'Monthly breakdown'}
              onPress={() => navigation.navigate('Expenses')}
            />
            <NavRow
              icon={<CreditCard size={18} color={C.brand} strokeWidth={1.75} />}
              label="Payments"
              sub="Collection by payment method"
              onPress={() => navigation.navigate('Payments')}
            />
            <NavRow
              icon={<FileText size={18} color={C.brand} strokeWidth={1.75} />}
              label="Vendor Bills"
              sub="Bills received from suppliers"
              onPress={() => navigation.navigate('VendorBills')}
            />
            <NavRow
              icon={<BarChart2 size={18} color={C.brand} strokeWidth={1.75} />}
              label="Cash Movement"
              sub="Money in vs money out"
              onPress={() => navigation.navigate('CashMovement')}
            />
            <NavRow
              icon={<BookOpen size={18} color={C.info} strokeWidth={1.75} />}
              label="Customer Ledger"
              sub={data ? `${data.ar.customer_count} open accounts` : 'Outstanding receivables'}
              onPress={() => navigation.navigate('CustomerLedger')}
            />
            <NavRow
              icon={<BookOpen size={18} color={C.warn} strokeWidth={1.75} />}
              label="Vendor Ledger"
              sub={data ? `${data.ap.vendor_count} open accounts` : 'Outstanding payables'}
              onPress={() => navigation.navigate('VendorLedger')}
              last
            />
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function SummaryTile({
  label, value, sub, subVariant, onPress,
}: {
  label: string;
  value: string;
  sub?: string;
  subVariant?: 'warn' | 'down';
  onPress: () => void;
}) {
  const subColor = subVariant === 'down' ? 'text-down' : 'text-warn';
  return (
    <TouchableOpacity
      className="flex-1 bg-surface rounded-2xl border border-line p-4"
      onPress={onPress}
      activeOpacity={0.75}
    >
      <Text className="text-caption text-ink-faint mb-1">{label}</Text>
      <Text className="text-heading font-bold text-ink" style={{ fontVariant: ['tabular-nums'] }}>
        {value}
      </Text>
      {sub != null && (
        <Text className={`text-micro mt-1 ${subColor}`}>{sub}</Text>
      )}
    </TouchableOpacity>
  );
}

function NavRow({
  icon, label, sub, onPress, last = false,
}: {
  icon: React.ReactNode;
  label: string;
  sub: string;
  onPress: () => void;
  last?: boolean;
}) {
  return (
    <TouchableOpacity
      className={`flex-row items-center px-4 py-3.5 ${last ? '' : 'border-b border-line-subtle'}`}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View className="w-8 h-8 rounded-lg bg-brand-subtle items-center justify-center mr-3">
        {icon}
      </View>
      <View className="flex-1">
        <Text className="text-label font-medium text-ink">{label}</Text>
        <Text className="text-caption text-ink-faint mt-0.5">{sub}</Text>
      </View>
      <ArrowRight size={16} color={C.inkFaint} strokeWidth={1.75} />
    </TouchableOpacity>
  );
}
