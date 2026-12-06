import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { C } from '../tokens';

interface Props {
  icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  label: string;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ icon: Icon, label, body, actionLabel, onAction }: Props) {
  return (
    <View className="flex-1 items-center justify-center px-8 py-16 gap-3">
      <Icon size={40} color={C.inkFaint} strokeWidth={1.5} />
      <Text className="text-title font-semibold text-ink text-center">{label}</Text>
      {body != null && (
        <Text className="text-body text-ink-muted text-center leading-relaxed">{body}</Text>
      )}
      {actionLabel != null && onAction != null && (
        <TouchableOpacity
          onPress={onAction}
          className="mt-2 bg-brand px-6 py-3 rounded-2xl"
          activeOpacity={0.8}
        >
          <Text className="text-heading font-semibold text-ink-inverse">{actionLabel}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}
