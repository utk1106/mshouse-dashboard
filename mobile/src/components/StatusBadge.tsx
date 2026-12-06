import React from 'react';
import { Text, View } from 'react-native';

type Status = 'in-stock' | 'low' | 'out' | 'paid' | 'unpaid' | 'partial';

const CONFIG: Record<Status, { label: string; bg: string; text: string }> = {
  'in-stock': { label: 'In Stock', bg: 'bg-up-bg',   text: 'text-up'   },
  'low':      { label: 'Low',      bg: 'bg-warn-bg',  text: 'text-warn' },
  'out':      { label: 'Out',      bg: 'bg-down-bg',  text: 'text-down' },
  'paid':     { label: 'Paid',     bg: 'bg-up-bg',    text: 'text-up'   },
  'unpaid':   { label: 'Unpaid',   bg: 'bg-down-bg',  text: 'text-down' },
  'partial':  { label: 'Partial',  bg: 'bg-warn-bg',  text: 'text-warn' },
};

interface Props {
  status: Status;
}

export function StatusBadge({ status }: Props) {
  const { label, bg, text } = CONFIG[status];
  return (
    <View className={`px-2 py-0.5 rounded-full ${bg}`}>
      <Text className={`text-micro font-semibold uppercase tracking-wide ${text}`}>
        {label}
      </Text>
    </View>
  );
}
