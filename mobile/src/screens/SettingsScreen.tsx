import { ChevronRight, Info, LogOut, Server } from 'lucide-react-native';
import React from 'react';
import { Alert, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../auth/AuthContext';
import { C } from '../tokens';

const APP_VERSION = '2.0.0';

export function SettingsScreen() {
  const { logout, owner } = useAuth();

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: () => logout() },
    ]);
  };

  return (
    <SafeAreaView className="flex-1 bg-canvas" edges={['bottom']}>
      <ScrollView contentContainerClassName="px-4 pt-4 pb-8">
        {/* Account section */}
        {owner != null && (
          <View className="bg-surface rounded-2xl border border-line p-4 mb-4">
            <View className="w-12 h-12 rounded-full bg-brand-subtle items-center justify-center mb-3">
              <Text className="text-heading font-bold text-brand">
                {owner.name?.charAt(0).toUpperCase() ?? 'O'}
              </Text>
            </View>
            <Text className="text-label font-semibold text-ink">{owner.name}</Text>
            <Text className="text-caption text-ink-faint mt-0.5">{owner.email}</Text>
          </View>
        )}

        {/* App info */}
        <View className="bg-surface rounded-2xl border border-line overflow-hidden mb-4">
          <SettingsRow
            icon={<Info size={16} color={C.brand} strokeWidth={1.75} />}
            label="App Version"
            value={APP_VERSION}
          />
          <SettingsRow
            icon={<Server size={16} color={C.brand} strokeWidth={1.75} />}
            label="Data Source"
            value="Odoo 18 · Live"
            last
          />
        </View>

        {/* Sign out */}
        <TouchableOpacity
          className="bg-down-bg rounded-2xl border border-down p-4 flex-row items-center"
          style={{ borderOpacity: 0.3 }}
          onPress={handleLogout}
          activeOpacity={0.75}
        >
          <LogOut size={18} color={C.down} strokeWidth={1.75} />
          <Text className="text-label font-semibold text-down ml-3">Sign Out</Text>
        </TouchableOpacity>

        <Text className="text-micro text-ink-faint text-center mt-6">
          Mohammadi Saree House · Owner Dashboard
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function SettingsRow({
  icon, label, value, last = false,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View className={`flex-row items-center px-4 py-3.5 ${last ? '' : 'border-b border-line-subtle'}`}>
      <View className="w-7 h-7 rounded-lg bg-brand-subtle items-center justify-center mr-3">
        {icon}
      </View>
      <Text className="flex-1 text-label text-ink">{label}</Text>
      <Text className="text-caption text-ink-muted">{value}</Text>
    </View>
  );
}
