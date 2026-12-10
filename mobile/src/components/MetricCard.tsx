import React from 'react';
import { Text, View } from 'react-native';

interface Props {
  label: string;
  value: string;
  sub?: React.ReactNode;
  accent?: boolean;
}

export function MetricCard({ label, value, sub, accent = false }: Props) {
  return (
    <View className="flex-1 bg-surface rounded-2xl p-4 mx-1 border border-line">
      <Text className="text-micro font-semibold text-ink-faint uppercase tracking-widest mb-1">
        {label}
      </Text>
      <Text
        className={`text-display font-bold ${accent ? 'text-brand' : 'text-ink'}`}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{ fontVariant: ['tabular-nums'] }}
      >
        {value}
      </Text>
      {sub != null && <View className="mt-1.5">{sub}</View>}
    </View>
  );
}
