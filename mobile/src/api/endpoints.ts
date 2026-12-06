import { apiClient } from './client';
import type {
  AccessTokenResponse,
  CashMovementResponse,
  CustomerLedgerResponse,
  ExpenseSummary,
  InventoryResponse,
  OwnerResponse,
  PaymentSummary,
  SalespersonResponse,
  SalesSummary,
  TokenResponse,
  TopProductsResponse,
  VendorBillsResponse,
  VendorLedgerResponse,
} from './types';

export type Period =
  | 'today'
  | 'yesterday'
  | 'week'
  | 'last_week'
  | 'month'
  | 'last_month';

export const AuthAPI = {
  login: (email: string, password: string) =>
    apiClient.post<TokenResponse>('/auth/login', { email, password }),

  refresh: (refresh_token: string) =>
    apiClient.post<AccessTokenResponse>('/auth/refresh', { refresh_token }),

  logout: (refresh_token: string) =>
    apiClient.post('/auth/logout', { refresh_token }),

  me: () => apiClient.get<OwnerResponse>('/auth/me'),
};

export const DashboardAPI = {
  sales: (period: Period) =>
    apiClient.get<SalesSummary>('/dashboard/sales', { params: { period } }),

  topProducts: (period: Period, limit = 20) =>
    apiClient.get<TopProductsResponse>('/dashboard/products/top', {
      params: { period, limit },
    }),

  inventory: (low_stock_threshold = 5) =>
    apiClient.get<InventoryResponse>('/dashboard/inventory', {
      params: { low_stock_threshold },
    }),

  salesperson: (period: Period) =>
    apiClient.get<SalespersonResponse>('/dashboard/salesperson', {
      params: { period },
    }),

  expenses: (period: Period) =>
    apiClient.get<ExpenseSummary>('/dashboard/expenses', {
      params: { period },
    }),

  payments: (period: Period) =>
    apiClient.get<PaymentSummary>('/dashboard/payments', {
      params: { period },
    }),

  vendorBills: (period: Period) =>
    apiClient.get<VendorBillsResponse>('/dashboard/vendor-bills', {
      params: { period },
    }),

  cashMovement: (period: Period) =>
    apiClient.get<CashMovementResponse>('/dashboard/cash-movement', {
      params: { period },
    }),

  customerLedger: () =>
    apiClient.get<CustomerLedgerResponse>('/dashboard/ledger/customers'),

  vendorLedger: () =>
    apiClient.get<VendorLedgerResponse>('/dashboard/ledger/vendors'),
};
