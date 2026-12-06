from pydantic import BaseModel


# ── Sales Summary ──────────────────────────────────────────────────────────────

class PeriodChange(BaseModel):
    revenue_change_pct: float | None
    order_count_change_pct: float | None


class SalesSummary(BaseModel):
    period: str
    date_from: str
    date_to: str
    total_revenue: float
    order_count: int
    avg_order_value: float
    vs_previous: PeriodChange


# ── Top Products ───────────────────────────────────────────────────────────────

class TopProduct(BaseModel):
    product_id: int
    product_name: str
    quantity_sold: float
    revenue: float
    revenue_pct: float


class TopProductsResponse(BaseModel):
    period: str
    date_from: str
    date_to: str
    products: list[TopProduct]


# ── Inventory ─────────────────────────────────────────────────────────────────

class StockItem(BaseModel):
    product_id: int
    product_name: str
    internal_ref: str | None
    qty_available: float
    uom: str
    is_low_stock: bool
    is_out_of_stock: bool


class InventoryResponse(BaseModel):
    total_products: int
    in_stock: int
    low_stock: int
    out_of_stock: int
    low_stock_threshold: int
    items: list[StockItem]


# ── Salesperson Performance ───────────────────────────────────────────────────

class SalespersonStat(BaseModel):
    user_id: int
    name: str
    order_count: int
    total_revenue: float
    avg_order_value: float
    revenue_pct: float


class SalespersonResponse(BaseModel):
    period: str
    date_from: str
    date_to: str
    salespeople: list[SalespersonStat]


# ── Expenses ──────────────────────────────────────────────────────────────────

class ExpenseChange(BaseModel):
    expense_change_pct: float | None
    bill_count_change_pct: float | None


class ExpenseVendor(BaseModel):
    vendor_id: int
    vendor_name: str
    total: float
    bill_count: int
    pct: float


class ExpenseSummary(BaseModel):
    period: str
    date_from: str
    date_to: str
    total_expenses: float
    bill_count: int
    vs_previous: ExpenseChange
    top_vendors: list[ExpenseVendor]


# ── Payments ──────────────────────────────────────────────────────────────────

class PaymentMethod(BaseModel):
    method_id: int
    method_name: str
    amount: float
    count: int
    pct: float


class PaymentSummary(BaseModel):
    period: str
    date_from: str
    date_to: str
    total_collected: float
    method_count: int
    methods: list[PaymentMethod]


# ── Vendor Bills ──────────────────────────────────────────────────────────────

class VendorBill(BaseModel):
    move_id: int
    name: str
    vendor_name: str
    invoice_date: str
    due_date: str | None
    amount_total: float
    amount_residual: float
    payment_state: str   # not_paid | partial | paid | in_payment | reversed
    is_overdue: bool


class VendorBillsResponse(BaseModel):
    period: str
    date_from: str
    date_to: str
    total_billed: float
    total_unpaid: float
    bill_count: int
    bills: list[VendorBill]


# ── Cash Movement ─────────────────────────────────────────────────────────────

class CashFlowEntry(BaseModel):
    date: str
    inbound: float
    outbound: float


class CashMovementResponse(BaseModel):
    period: str
    date_from: str
    date_to: str
    total_inbound: float   # POS revenue collected
    total_outbound: float  # vendor payments sent
    net: float
    entries: list[CashFlowEntry]


# ── Customer Ledger (AR) ──────────────────────────────────────────────────────

class CustomerBalance(BaseModel):
    partner_id: int
    partner_name: str
    amount_due: float
    invoice_count: int
    has_overdue: bool


class CustomerLedgerResponse(BaseModel):
    total_receivable: float
    total_overdue: float
    customer_count: int
    customers: list[CustomerBalance]


# ── Vendor Ledger (AP) ────────────────────────────────────────────────────────

class VendorBalance(BaseModel):
    partner_id: int
    partner_name: str
    amount_due: float
    bill_count: int
    has_overdue: bool


class VendorLedgerResponse(BaseModel):
    total_payable: float
    total_overdue: float
    vendor_count: int
    vendors: list[VendorBalance]
