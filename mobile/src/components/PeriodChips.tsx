import React from 'react';
import { ScrollView, Text, TouchableOpacity } from 'react-native';
import type { Period } from '../api/endpoints';

const PERIODS: { key: Period; label: string }[] = [
  { key: 'today',      label: 'Today' },
  { key: 'yesterday',  label: 'Yesterday' },
  { key: 'week',       label: 'This Week' },
  { key: 'last_week',  label: 'Last Week' },
  { key: 'month',      label: 'This Month' },
  { key: 'last_month', label: 'Last Month' },
];

interface Props {
  value: Period;
  onChange: (p: Period) => void;
}

export function PeriodChips({ value, onChange }: Props) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0 }}
      contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 10, gap: 8, alignItems: 'center' }}
    >
      {PERIODS.map(p => {
        const active = p.key === value;
        return (
          <TouchableOpacity
            key={p.key}
            onPress={() => onChange(p.key)}
            activeOpacity={0.7}
            className={`px-3.5 py-1.5 rounded-full ${
              active ? 'bg-brand' : 'bg-line-subtle'
            }`}
          >
            <Text className={`text-label font-medium ${active ? 'text-ink-inverse' : 'text-ink-muted'}`}>
              {p.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}
