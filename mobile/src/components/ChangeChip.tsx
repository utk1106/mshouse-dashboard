import { TrendingDown, TrendingUp } from 'lucide-react-native';
import React from 'react';
import { Text, View } from 'react-native';
import { C } from '../tokens';

interface Props {
  value: number | null;
  invert?: boolean;
}

export function ChangeChip({ value, invert = false }: Props) {
  if (value === null) {
    return <Text className="text-caption text-ink-faint">vs prev —</Text>;
  }
  const positive = value >= 0;
  const good = invert ? !positive : positive;
  const color = good ? C.up : C.down;
  const bgClass = good ? 'bg-up-bg' : 'bg-down-bg';
  const textClass = good ? 'text-up' : 'text-down';

  return (
    <View className={`flex-row items-center gap-0.5 px-1.5 py-0.5 rounded-full ${bgClass}`}>
      {positive
        ? <TrendingUp size={10} color={color} strokeWidth={2.5} />
        : <TrendingDown size={10} color={color} strokeWidth={2.5} />
      }
      <Text className={`text-caption font-semibold ${textClass}`}>
        {Math.abs(value).toFixed(1)}%
      </Text>
    </View>
  );
}
