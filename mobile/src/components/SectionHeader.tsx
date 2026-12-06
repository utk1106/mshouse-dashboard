import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';

interface Props {
  label: string;
  action?: string;
  onAction?: () => void;
}

export function SectionHeader({ label, action, onAction }: Props) {
  return (
    <View className="flex-row items-center justify-between px-4 pt-5 pb-2">
      <Text className="text-micro font-semibold text-ink-faint uppercase tracking-widest">
        {label}
      </Text>
      {action != null && (
        <TouchableOpacity onPress={onAction} hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}>
          <Text className="text-label font-semibold text-brand">{action}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}
