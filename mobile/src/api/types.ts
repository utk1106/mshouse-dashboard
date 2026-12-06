export interface PeriodChange {
  revenue_change_pct: number | null;
  order_count_change_pct: number | null;
}

export interface SalesSummary {
  period: string;
  date_from: string;
  date_to: string;
  total_revenue: number;
  order_count: number;
  avg_order_value: number;
  vs_previous: PeriodChange;
}

export interface TopProduct {
  product_id: number;
  product_name: string;
  quantity_sold: number;
  revenue: number;
  revenue_pct: number;
}

export interface TopProductsResponse {
  period: string;
  date_from: string;
  date_to: string;
  products: TopProduct[];
}

export interface StockItem {
  product_id: number;
  product_name: string;
  internal_ref: string | null;
  qty_available: number;
  uom: string;
  is_low_stock: boolean;
  is_out_of_stock: boolean;
}

export interface InventoryResponse {
  total_products: number;
  in_stock: number;
  low_stock: number;
  out_of_stock: number;
  low_stock_threshold: number;
  items: StockItem[];
}

export interface SalespersonStat {
  user_id: number;
  name: string;
  order_count: number;
  total_revenue: number;
  avg_order_value: number;
  revenue_pct: number;
}

export interface SalespersonResponse {
  period: string;
  date_from: string;
  date_to: string;
  salespeople: SalespersonStat[];
}

export interface ExpenseChange {
  expense_change_pct: number | null;
  bill_count_change_pct: number | null;
}

export interface ExpenseVendor {
  vendor_id: number;
  vendor_name: string;
  total: number;
  bill_count: number;
  pct: number;
}

export interface ExpenseSummary {
  period: string;
  date_from: string;
  date_to: string;
  total_expenses: number;
  bill_count: number;
  vs_previous: ExpenseChange;
  top_vendors: ExpenseVendor[];
}

// ── Payments ──────────────────────────────────────────────────────────────────

export interface PaymentMethod {
  method_id: number;
  method_name: string;
  amount: number;
  count: number;
  pct: number;
}

export interface PaymentSummary {
  period: string;
  date_from: string;
  date_to: string;
  total_collected: number;
  method_count: number;
  methods: PaymentMethod[];
}

// ── Vendor Bills ──────────────────────────────────────────────────────────────

export interface VendorBill {
  move_id: number;
  name: string;
  vendor_name: string;
  invoice_date: string;
  due_date: string | null;
  amount_total: number;
  amount_residual: number;
  payment_state: 'not_paid' | 'partial' | 'paid' | 'in_payment' | 'reversed';
  is_overdue: boolean;
}

export interface VendorBillsResponse {
  period: string;
  date_from: string;
  date_to: string;
  total_billed: number;
  total_unpaid: number;
  bill_count: number;
  bills: VendorBill[];
}

// ── Cash Movement ─────────────────────────────────────────────────────────────

export interface CashFlowEntry {
  date: string;
  inbound: number;
  outbound: number;
}

export interface CashMovementResponse {
  period: string;
  date_from: string;
  date_to: string;
  total_inbound: number;
  total_outbound: number;
  net: number;
  entries: CashFlowEntry[];
}

// ── Customer Ledger ───────────────────────────────────────────────────────────

export interface CustomerBalance {
  partner_id: number;
  partner_name: string;
  amount_due: number;
  invoice_count: number;
  has_overdue: boolean;
}

export interface CustomerLedgerResponse {
  total_receivable: number;
  total_overdue: number;
  customer_count: number;
  customers: CustomerBalance[];
}

// ── Vendor Ledger ─────────────────────────────────────────────────────────────

export interface VendorBalance {
  partner_id: number;
  partner_name: string;
  amount_due: number;
  bill_count: number;
  has_overdue: boolean;
}

export interface VendorLedgerResponse {
  total_payable: number;
  total_overdue: number;
  vendor_count: number;
  vendors: VendorBalance[];
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export interface AccessTokenResponse {
  access_token: string;
  token_type: string;
}

export interface OwnerResponse {
  id: number;
  email: string;
  name: string;
  is_active: boolean;
}
