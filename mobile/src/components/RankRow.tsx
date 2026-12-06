import React from 'react';
import { Text, View } from 'react-native';

interface Props {
  rank: number;
  name: string;
  value: string;
  meta?: string;
}

export function RankRow({ rank, name, value, meta }: Props) {
  return (
    <View className="flex-row items-center px-4 py-3 border-b border-line-subtle last:border-0">
      <Text className="text-micro font-bold text-ink-faint w-5 mr-3 text-center">{rank}</Text>
      <View className="flex-1">
        <Text className="text-body text-ink" numberOfLines={1}>{name}</Text>
        {meta != null && <Text className="text-caption text-ink-faint mt-0.5">{meta}</Text>}
      </View>
      <Text className="text-label font-semibold text-ink" style={{ fontVariant: ['tabular-nums'] }}>
        {value}
      </Text>
    </View>
  );
}
