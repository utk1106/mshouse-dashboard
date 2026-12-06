import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import {
  LayoutDashboard,
  LogOut,
  Package,
  Receipt,
  Settings,
  TrendingUp,
  Users,
} from 'lucide-react-native';
import React from 'react';
import { ActivityIndicator, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { CashMovementScreen } from '../screens/CashMovementScreen';
import { CustomerLedgerScreen } from '../screens/CustomerLedgerScreen';
import { DashboardScreen } from '../screens/DashboardScreen';
import { ExpensesScreen } from '../screens/ExpensesScreen';
import { FinanceHubScreen } from '../screens/FinanceHubScreen';
import { InventoryScreen } from '../screens/InventoryScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { PaymentsScreen } from '../screens/PaymentsScreen';
import { SalespersonScreen } from '../screens/SalespersonScreen';
import { SalesScreen } from '../screens/SalesScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { VendorBillsScreen } from '../screens/VendorBillsScreen';
import { VendorLedgerScreen } from '../screens/VendorLedgerScreen';
import { C } from '../tokens';

const RootStack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const HomeStack = createNativeStackNavigator();
const FinanceStack = createNativeStackNavigator();

const TAB_BAR_STYLE = {
  backgroundColor: C.surface,
  borderTopColor: C.line,
};

const HEADER_STYLE = {
  backgroundColor: C.surface,
};

function commonHeaderOptions(logout: () => void) {
  return {
    headerStyle: HEADER_STYLE,
    headerTitleStyle: { color: C.ink, fontWeight: '700' as const },
    headerShadowVisible: false,
    headerRight: () => (
      <TouchableOpacity
        onPress={logout}
        style={{ marginRight: 16 }}
        hitSlop={{ top: 10, right: 10, bottom: 10, left: 10 }}
      >
        <LogOut size={20} color={C.inkFaint} strokeWidth={2} />
      </TouchableOpacity>
    ),
  };
}

function HomeStackNav({ logout }: { logout: () => void }) {
  return (
    <HomeStack.Navigator screenOptions={commonHeaderOptions(logout)}>
      <HomeStack.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={({ navigation }) => ({
          title: 'Overview',
          headerRight: () => (
            <View className="flex-row items-center gap-4 mr-4">
              <TouchableOpacity
                onPress={() => navigation.navigate('Settings')}
                hitSlop={{ top: 10, right: 10, bottom: 10, left: 10 }}
              >
                <Settings size={20} color={C.inkFaint} strokeWidth={1.75} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={logout}
                hitSlop={{ top: 10, right: 10, bottom: 10, left: 10 }}
              >
                <LogOut size={20} color={C.inkFaint} strokeWidth={2} />
              </TouchableOpacity>
            </View>
          ),
        })}
      />
      <HomeStack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{ title: 'Settings' }}
      />
    </HomeStack.Navigator>
  );
}

function FinanceStackNav({ logout }: { logout: () => void }) {
  return (
    <FinanceStack.Navigator screenOptions={commonHeaderOptions(logout)}>
      <FinanceStack.Screen
        name="FinanceHub"
        component={FinanceHubScreen}
        options={{ title: 'Finance' }}
      />
      <FinanceStack.Screen
        name="Expenses"
        component={ExpensesScreen}
        options={{ title: 'Expenses' }}
      />
      <FinanceStack.Screen
        name="Payments"
        component={PaymentsScreen}
        options={{ title: 'Payments' }}
      />
      <FinanceStack.Screen
        name="VendorBills"
        component={VendorBillsScreen}
        options={{ title: 'Vendor Bills' }}
      />
      <FinanceStack.Screen
        name="CashMovement"
        component={CashMovementScreen}
        options={{ title: 'Cash Movement' }}
      />
      <FinanceStack.Screen
        name="CustomerLedger"
        component={CustomerLedgerScreen}
        options={{ title: 'Customer Ledger' }}
      />
      <FinanceStack.Screen
        name="VendorLedger"
        component={VendorLedgerScreen}
        options={{ title: 'Vendor Ledger' }}
      />
    </FinanceStack.Navigator>
  );
}

function MainTabs() {
  const { logout } = useAuth();

  return (
    <Tab.Navigator
      screenOptions={{
        tabBarActiveTintColor: C.brand,
        tabBarInactiveTintColor: C.inkFaint,
        tabBarStyle: TAB_BAR_STYLE,
        headerShown: false,
      }}
    >
      <Tab.Screen
        name="HomeTab"
        options={{
          title: 'Home',
          tabBarIcon: ({ color }) => (
            <LayoutDashboard size={22} color={color} strokeWidth={1.75} />
          ),
        }}
      >
        {() => <HomeStackNav logout={logout} />}
      </Tab.Screen>

      <Tab.Screen
        name="SalesTab"
        component={SalesScreen}
        options={({ navigation: nav }) => ({
          title: 'Sales',
          tabBarIcon: ({ color }) => (
            <TrendingUp size={22} color={color} strokeWidth={1.75} />
          ),
          ...commonHeaderOptions(logout),
          headerShown: true,
          headerTitle: 'Sales',
        })}
      />

      <Tab.Screen
        name="FinanceTab"
        options={{
          title: 'Finance',
          tabBarIcon: ({ color }) => (
            <Receipt size={22} color={color} strokeWidth={1.75} />
          ),
        }}
      >
        {() => <FinanceStackNav logout={logout} />}
      </Tab.Screen>

      <Tab.Screen
        name="StockTab"
        component={InventoryScreen}
        options={{
          title: 'Stock',
          tabBarIcon: ({ color }) => (
            <Package size={22} color={color} strokeWidth={1.75} />
          ),
          ...commonHeaderOptions(logout),
          headerShown: true,
          headerTitle: 'Inventory',
        }}
      />

      <Tab.Screen
        name="TeamTab"
        component={SalespersonScreen}
        options={{
          title: 'Team',
          tabBarIcon: ({ color }) => (
            <Users size={22} color={color} strokeWidth={1.75} />
          ),
          ...commonHeaderOptions(logout),
          headerShown: true,
          headerTitle: 'Team',
        }}
      />
    </Tab.Navigator>
  );
}

export function RootNavigator() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-canvas">
        <ActivityIndicator size="large" color={C.brand} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <RootStack.Navigator screenOptions={{ headerShown: false }}>
        {isAuthenticated ? (
          <RootStack.Screen name="Main" component={MainTabs} />
        ) : (
          <RootStack.Screen name="Login" component={LoginScreen} />
        )}
      </RootStack.Navigator>
    </NavigationContainer>
  );
}
