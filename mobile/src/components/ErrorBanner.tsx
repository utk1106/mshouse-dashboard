import { XCircle } from 'lucide-react-native';
import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { C } from '../tokens';

interface Props {
  message: string;
  onRetry?: () => void;
}

export function ErrorBanner({ message, onRetry }: Props) {
  return (
    <View className="mx-4 my-2 flex-row items-center gap-3 bg-down-bg rounded-2xl px-4 py-3">
      <XCircle size={16} color={C.down} strokeWidth={2} />
      <Text className="flex-1 text-label text-ink">{message}</Text>
      {onRetry != null && (
        <TouchableOpacity onPress={onRetry} hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}>
          <Text className="text-label font-semibold text-brand">Retry</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}
