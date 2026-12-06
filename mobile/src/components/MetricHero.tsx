import React from 'react';
import { Text, View } from 'react-native';

interface Props {
  label: string;
  value: string;
  change?: React.ReactNode;
}

export function MetricHero({ label, value, change }: Props) {
  return (
    <View className="px-4 pt-2 pb-4">
      <View className="flex-row items-center gap-2 mb-1">
        <Text className="text-micro font-semibold text-ink-faint uppercase tracking-widest">
          {label}
        </Text>
        {change}
      </View>
      <Text
        className="text-hero font-bold text-ink"
        style={{ fontVariant: ['tabular-nums'] }}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Text>
    </View>
  );
}
