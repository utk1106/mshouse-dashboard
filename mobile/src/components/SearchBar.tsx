import { Search, X } from 'lucide-react-native';
import React from 'react';
import { TextInput, TouchableOpacity, View } from 'react-native';
import { C } from '../tokens';

interface Props {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}

export function SearchBar({ value, onChange, placeholder = 'Search…' }: Props) {
  return (
    <View className="mx-4 mb-3 flex-row items-center bg-surface border border-line rounded-xl px-3 h-11">
      <Search size={15} color={C.inkFaint} strokeWidth={2} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={C.inkFaint}
        returnKeyType="search"
        className="flex-1 mx-2 text-body text-ink"
      />
      {value.length > 0 && (
        <TouchableOpacity onPress={() => onChange('')} hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}>
          <X size={14} color={C.inkFaint} strokeWidth={2} />
        </TouchableOpacity>
      )}
    </View>
  );
}
