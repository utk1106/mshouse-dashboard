import React from 'react';
import { Text, View } from 'react-native';

interface Row {
  label: string;
  amount: string;
  pct: number;
  color: 'brand' | 'gold';
}

interface Props {
  rows: Row[];
}

export function SplitBar({ rows }: Props) {
  return (
    <View className="px-4 pb-4 gap-2">
      {rows.map(row => (
        <View key={row.label} className="gap-1">
          <View className="flex-row justify-between items-center">
            <Text className="text-label text-ink-muted">{row.label}</Text>
            <Text className="text-label font-semibold text-ink" style={{ fontVariant: ['tabular-nums'] }}>
              {row.amount}
            </Text>
          </View>
          <View className="h-1.5 bg-line-subtle rounded-full overflow-hidden">
            <View
              className={`h-1.5 rounded-full ${row.color === 'brand' ? 'bg-brand' : 'bg-gold'}`}
              style={{ width: `${Math.min(row.pct, 100)}%` }}
            />
          </View>
        </View>
      ))}
    </View>
  );
}
