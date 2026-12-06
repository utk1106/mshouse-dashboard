import { AlertTriangle, Info } from 'lucide-react-native';
import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { C } from '../tokens';

type Variant = 'warn' | 'down' | 'info';

const CONFIG: Record<Variant, { bg: string; color: string; Icon: typeof AlertTriangle }> = {
  warn: { bg: 'bg-warn-bg', color: C.warn, Icon: AlertTriangle },
  down: { bg: 'bg-down-bg', color: C.down, Icon: AlertTriangle },
  info: { bg: 'bg-info-bg', color: C.info, Icon: Info },
};

interface Props {
  message: string;
  variant?: Variant;
  onPress?: () => void;
}

export function AlertRow({ message, variant = 'warn', onPress }: Props) {
  const { bg, color, Icon } = CONFIG[variant];
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={onPress == null}
      activeOpacity={0.7}
      className={`mx-4 my-1 flex-row items-center gap-3 ${bg} rounded-xl px-4 py-3`}
    >
      <Icon size={15} color={color} strokeWidth={2} />
      <Text className="flex-1 text-label text-ink">{message}</Text>
    </TouchableOpacity>
  );
}
