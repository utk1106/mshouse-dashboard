import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth/AuthContext';
import { C } from '../tokens';

export function LoginScreen() {
  const { login, isLoading, error } = useAuth();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const disabled = isLoading || !email.trim() || !password;

  const handleLogin = async () => {
    if (disabled) return;
    try {
      await login(email.trim(), password);
    } catch {}
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-canvas"
      style={{ paddingTop: insets.top }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerClassName="flex-grow p-6 justify-center"
        keyboardShouldPersistTaps="handled"
      >
        {/* Brand header */}
        <View className="items-center mb-10">
          <Text className="text-display font-extrabold text-brand tracking-widest">
            Mohammadi
          </Text>
          <Text className="text-title font-semibold text-gold tracking-widest mt-0.5">
            Saree House
          </Text>
          <Text className="text-label text-ink-muted mt-2">Owner Dashboard</Text>
        </View>

        {/* Form card */}
        <View className="bg-surface rounded-2xl border border-line p-5">
          {error != null && (
            <Text className="text-label text-down text-center mb-4">{error}</Text>
          )}

          <Text className="text-caption font-medium text-ink-muted mb-1">Email</Text>
          <TextInput
            className="border border-line rounded-xl px-3.5 py-3 text-body text-ink bg-canvas mb-4"
            value={email}
            onChangeText={setEmail}
            placeholder="owner@example.com"
            placeholderTextColor={C.inkFaint}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="next"
          />

          <Text className="text-caption font-medium text-ink-muted mb-1">Password</Text>
          <View className="flex-row items-center mb-4">
            <TextInput
              className="flex-1 border border-line rounded-xl px-3.5 py-3 text-body text-ink bg-canvas"
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              placeholderTextColor={C.inkFaint}
              secureTextEntry={!showPassword}
              returnKeyType="done"
              onSubmitEditing={handleLogin}
            />
            <TouchableOpacity
              onPress={() => setShowPassword(v => !v)}
              className="px-3 pb-0.5"
              hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}
            >
              <Text className="text-caption font-medium text-brand">
                {showPassword ? 'Hide' : 'Show'}
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            className={`bg-brand rounded-xl py-3.5 items-center mt-1 ${disabled ? 'opacity-40' : ''}`}
            onPress={handleLogin}
            disabled={disabled}
            activeOpacity={0.8}
          >
            {isLoading ? (
              <ActivityIndicator color={C.inkInverse} />
            ) : (
              <Text className="text-label font-semibold text-ink-inverse">Sign In</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
