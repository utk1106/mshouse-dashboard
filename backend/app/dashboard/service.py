"""
Dashboard service — all Odoo read_group / search_read calls and aggregations.

All Odoo datetimes are stored in timezone.utc.  "Today / this week / this month" are
interpreted in Kuwait time (Asia/Kuwait, timezone.utc+3) and converted to timezone.utc before
being sent to Odoo.
"""

import asyncio
import logging
from datetime import datetime, timedelta, timezone
from typing import Literal

import pytz

from app.cache import cached
from app.dashboard.schemas import (
    CashFlowEntry,
    CashMovementResponse,
    CustomerBalance,
    CustomerLedgerResponse,
    ExpenseChange,
    ExpenseSummary,
    ExpenseVendor,
    InventoryResponse,
    PaymentMethod,
    PaymentSummary,
    PeriodChange,
    SalesSummary,
    SalespersonResponse,
    SalespersonStat,
    StockItem,
    TopProduct,
    TopProductsResponse,
    VendorBalance,
    VendorBill,
    VendorBillsResponse,
    VendorLedgerResponse,
)
from app.odoo.client import OdooClient

logger = logging.getLogger(__name__)

KUWAIT_TZ = pytz.timezone("Asia/Kuwait")
Period = Literal["today", "yesterday", "week", "last_week", "month", "last_month"]

_ODOO_DT_FMT = "%Y-%m-%d %H:%M:%S"


# ── Period helpers ─────────────────────────────────────────────────────────────

def _now_kuwait() -> datetime:
    return datetime.now(KUWAIT_TZ)


def _to_utc_range(date_from: datetime, date_to: datetime) -> tuple[str, str]:
    """Convert Kuwait-aware datetimes to timezone.utc strings for Odoo domain filters."""
    utc_from = date_from.astimezone(timezone.utc)
    utc_to = date_to.astimezone(timezone.utc)
    return utc_from.strftime(_ODOO_DT_FMT), utc_to.strftime(_ODOO_DT_FMT)


def resolve_period(period: Period) -> tuple[datetime, datetime, datetime, datetime]:
    """
    Returns (current_from, current_to, prev_from, prev_to) as Kuwait-aware datetimes.
    prev_* is the same-length window immediately before the current one.
    """
    now = _now_kuwait()
    today = now.date()

    if period == "today":
        df = KUWAIT_TZ.localize(datetime(today.year, today.month, today.day, 0, 0, 0))
        dt = KUWAIT_TZ.localize(datetime(today.year, today.month, today.day, 23, 59, 59))
        pf = df - timedelta(days=1)
        pt = dt - timedelta(days=1)

    elif period == "yesterday":
        yest = today - timedelta(days=1)
        df = KUWAIT_TZ.localize(datetime(yest.year, yest.month, yest.day, 0, 0, 0))
        dt = KUWAIT_TZ.localize(datetime(yest.year, yest.month, yest.day, 23, 59, 59))
        pf = df - timedelta(days=1)
        pt = dt - timedelta(days=1)

    elif period == "week":
        # Monday → today
        monday = today - timedelta(days=today.weekday())
        df = KUWAIT_TZ.localize(datetime(monday.year, monday.month, monday.day, 0, 0, 0))
        dt = KUWAIT_TZ.localize(datetime(today.year, today.month, today.day, 23, 59, 59))
        pf = df - timedelta(weeks=1)
        pt = dt - timedelta(weeks=1)

    elif period == "last_week":
        this_monday = today - timedelta(days=today.weekday())
        last_monday = this_monday - timedelta(weeks=1)
        last_sunday = this_monday - timedelta(days=1)
        df = KUWAIT_TZ.localize(datetime(last_monday.year, last_monday.month, last_monday.day, 0, 0, 0))
        dt = KUWAIT_TZ.localize(datetime(last_sunday.year, last_sunday.month, last_sunday.day, 23, 59, 59))
        pf = df - timedelta(weeks=1)
        pt = dt - timedelta(weeks=1)

    elif period == "month":
        df = KUWAIT_TZ.localize(datetime(today.year, today.month, 1, 0, 0, 0))
        dt = KUWAIT_TZ.localize(datetime(today.year, today.month, today.day, 23, 59, 59))
        # Previous month: same day range
        prev_month_end = df - timedelta(days=1)
        prev_month_start = KUWAIT_TZ.localize(
            datetime(prev_month_end.year, prev_month_end.month, 1, 0, 0, 0)
        )
        pf = prev_month_start
        pt = KUWAIT_TZ.localize(
            datetime(prev_month_end.year, prev_month_end.month, prev_month_end.day, 23, 59, 59)
        )

    else:  # last_month
        first_of_this = KUWAIT_TZ.localize(datetime(today.year, today.month, 1, 0, 0, 0))
        last_of_prev = first_of_this - timedelta(days=1)
        df = KUWAIT_TZ.localize(datetime(last_of_prev.year, last_of_prev.month, 1, 0, 0, 0))
        dt = KUWAIT_TZ.localize(
            datetime(last_of_prev.year, last_of_prev.month, last_of_prev.day, 23, 59, 59)
        )
        prev_prev_last = df - timedelta(days=1)
        pf = KUWAIT_TZ.localize(datetime(prev_prev_last.year, prev_prev_last.month, 1, 0, 0, 0))
        pt = KUWAIT_TZ.localize(
            datetime(prev_prev_last.year, prev_prev_last.month, prev_prev_last.day, 23, 59, 59)
        )

    return df, dt, pf, pt


def _pct_change(current: float, previous: float) -> float | None:
    if previous == 0:
        return None
    return round((current - previous) / previous * 100, 1)


def _fmt_date(dt: datetime) -> str:
    return dt.strftime("%Y-%m-%d")


# ── Sales Summary ──────────────────────────────────────────────────────────────

@cached(ttl=300, key_fn=lambda odoo, period, date_from, date_to: ("sales", period, date_from, date_to))
async def get_sales_summary(
    odoo: OdooClient,
    period: str,
    date_from: str,
    date_to: str,
) -> SalesSummary:
    """
    `date_from` / `date_to` are timezone.utc strings in ODOO_DT_FMT.
    `period` is only used for the response label.
    """
    domain_base = [["state", "=", "done"]]

    async def _fetch(df: str, dt: str) -> tuple[float, int]:
        domain = domain_base + [["date_order", ">=", df], ["date_order", "<=", dt]]
        groups = await odoo.call(
            "pos.order", "read_group",
            [domain, ["amount_total:sum"], []],
            {"lazy": False},
        )
        if not groups:
            return 0.0, 0
        g = groups[0]
        return float(g.get("amount_total", 0) or 0), int(g.get("__count", 0))

    # Resolve previous period
    df_kw, dt_kw, pf_kw, pt_kw = resolve_period(period)  # type: ignore[arg-type]
    prev_from, prev_to = _to_utc_range(pf_kw, pt_kw)

    (revenue, count), (prev_revenue, prev_count) = await asyncio.gather(
        _fetch(date_from, date_to),
        _fetch(prev_from, prev_to),
    )

    return SalesSummary(
        period=period,
        date_from=date_from[:10],
        date_to=date_to[:10],
        total_revenue=round(revenue, 3),
        order_count=count,
        avg_order_value=round(revenue / count, 3) if count else 0.0,
        vs_previous=PeriodChange(
            revenue_change_pct=_pct_change(revenue, prev_revenue),
            order_count_change_pct=_pct_change(count, prev_count),
        ),
    )


# ── Top Products ───────────────────────────────────────────────────────────────

@cached(ttl=300, key_fn=lambda odoo, period, date_from, date_to, limit: ("products", period, date_from, date_to, limit))
async def get_top_products(
    odoo: OdooClient,
    period: str,
    date_from: str,
    date_to: str,
    limit: int = 20,
) -> TopProductsResponse:
    domain = [
        ["order_id.state", "=", "done"],
        ["order_id.date_order", ">=", date_from],
        ["order_id.date_order", "<=", date_to],
    ]
    groups = await odoo.call(
        "pos.order.line", "read_group",
        [domain, ["product_id", "qty:sum", "price_subtotal_incl:sum"], ["product_id"]],
        {"orderby": "price_subtotal_incl desc", "limit": limit, "lazy": False},
    )

    total_revenue = sum(float(g.get("price_subtotal_incl", 0) or 0) for g in groups)

    products = []
    for g in groups:
        revenue = float(g.get("price_subtotal_incl", 0) or 0)
        pid_field = g.get("product_id")
        if isinstance(pid_field, list):
            pid, pname = pid_field[0], pid_field[1]
        else:
            pid, pname = int(pid_field or 0), "Unknown"

        products.append(TopProduct(
            product_id=pid,
            product_name=pname,
            quantity_sold=round(float(g.get("qty", 0) or 0), 3),
            revenue=round(revenue, 3),
            revenue_pct=round(revenue / total_revenue * 100, 1) if total_revenue else 0.0,
        ))

    return TopProductsResponse(
        period=period,
        date_from=date_from[:10],
        date_to=date_to[:10],
        products=products,
    )


# ── Inventory ─────────────────────────────────────────────────────────────────

@cached(ttl=120, key_fn=lambda odoo, threshold: ("inventory", threshold))
async def get_inventory(odoo: OdooClient, threshold: int = 5) -> InventoryResponse:
    products = await odoo.call(
        "product.product", "search_read",
        [[["available_in_pos", "=", True], ["active", "=", True]]],
        {
            "fields": ["id", "name", "default_code", "qty_available", "uom_id"],
        },
    )

    items: list[StockItem] = []
    for p in products:
        qty = float(p.get("qty_available", 0) or 0)
        uom = p.get("uom_id")
        uom_name = uom[1] if isinstance(uom, list) else str(uom or "Units")
        items.append(StockItem(
            product_id=p["id"],
            product_name=p.get("name", ""),
            internal_ref=p.get("default_code") or None,
            qty_available=round(qty, 3),
            uom=uom_name,
            is_low_stock=0 < qty <= threshold,
            is_out_of_stock=qty <= 0,
        ))

    items.sort(key=lambda x: x.qty_available)

    out_of_stock = sum(1 for i in items if i.is_out_of_stock)
    low_stock = sum(1 for i in items if i.is_low_stock)
    in_stock = len(items) - out_of_stock - low_stock

    return InventoryResponse(
        total_products=len(items),
        in_stock=in_stock,
        low_stock=low_stock,
        out_of_stock=out_of_stock,
        low_stock_threshold=threshold,
        items=items,
    )


# ── Salesperson Performance ───────────────────────────────────────────────────

@cached(ttl=300, key_fn=lambda odoo, period, date_from, date_to: ("salesperson", period, date_from, date_to))
async def get_salesperson_performance(
    odoo: OdooClient,
    period: str,
    date_from: str,
    date_to: str,
) -> SalespersonResponse:
    domain = [
        ["state", "=", "done"],
        ["date_order", ">=", date_from],
        ["date_order", "<=", date_to],
        ["user_id", "!=", False],
    ]
    groups = await odoo.call(
        "pos.order", "read_group",
        [domain, ["user_id", "amount_total:sum"], ["user_id"]],
        {"orderby": "amount_total desc", "lazy": False},
    )

    total_revenue = sum(float(g.get("amount_total", 0) or 0) for g in groups)

    salespeople: list[SalespersonStat] = []
    for g in groups:
        revenue = float(g.get("amount_total", 0) or 0)
        count = int(g.get("__count", 0))
        uid_field = g.get("user_id")
        if isinstance(uid_field, list):
            uid, uname = uid_field[0], uid_field[1]
        else:
            uid, uname = int(uid_field or 0), "Unknown"

        salespeople.append(SalespersonStat(
            user_id=uid,
            name=uname,
            order_count=count,
            total_revenue=round(revenue, 3),
            avg_order_value=round(revenue / count, 3) if count else 0.0,
            revenue_pct=round(revenue / total_revenue * 100, 1) if total_revenue else 0.0,
        ))

    return SalespersonResponse(
        period=period,
        date_from=date_from[:10],
        date_to=date_to[:10],
        salespeople=salespeople,
    )


# ── Expenses ──────────────────────────────────────────────────────────────────

@cached(ttl=300, key_fn=lambda odoo, period, kw_date_from, kw_date_to: ("expenses", period, kw_date_from, kw_date_to))
async def get_expense_summary(
    odoo: OdooClient,
    period: str,
    kw_date_from: str,  # YYYY-MM-DD in Kuwait time (invoice_date is a Date field)
    kw_date_to: str,
) -> ExpenseSummary:
    _base_domain = [
        ["move_type", "=", "in_invoice"],
        ["state", "=", "posted"],
    ]

    async def _fetch_total(df: str, dt: str) -> tuple[float, int]:
        domain = _base_domain + [["invoice_date", ">=", df], ["invoice_date", "<=", dt]]
        groups = await odoo.call(
            "account.move", "read_group",
            [domain, ["amount_total:sum"], []],
            {"lazy": False},
        )
        if not groups:
            return 0.0, 0
        g = groups[0]
        return float(g.get("amount_total", 0) or 0), int(g.get("__count", 0))

    async def _fetch_vendors(df: str, dt: str) -> list:
        domain = _base_domain + [["invoice_date", ">=", df], ["invoice_date", "<=", dt]]
        return await odoo.call(
            "account.move", "read_group",
            [domain, ["partner_id", "amount_total:sum"], ["partner_id"]],
            {"orderby": "amount_total desc", "limit": 10, "lazy": False},
        )

    # Previous period date strings (also Kuwait Date format)
    df_kw, dt_kw, pf_kw, pt_kw = resolve_period(period)  # type: ignore[arg-type]
    prev_from = pf_kw.strftime("%Y-%m-%d")
    prev_to = pt_kw.strftime("%Y-%m-%d")

    (total, count), (prev_total, prev_count), vendor_groups = await asyncio.gather(
        _fetch_total(kw_date_from, kw_date_to),
        _fetch_total(prev_from, prev_to),
        _fetch_vendors(kw_date_from, kw_date_to),
    )

    vendors: list[ExpenseVendor] = []
    for g in vendor_groups:
        amt = float(g.get("amount_total", 0) or 0)
        vid_field = g.get("partner_id")
        if isinstance(vid_field, list):
            vid, vname = vid_field[0], vid_field[1]
        else:
            vid, vname = int(vid_field or 0), "Unknown"
        vendors.append(ExpenseVendor(
            vendor_id=vid,
            vendor_name=vname,
            total=round(amt, 3),
            bill_count=int(g.get("__count", 0)),
            pct=round(amt / total * 100, 1) if total else 0.0,
        ))

    return ExpenseSummary(
        period=period,
        date_from=kw_date_from,
        date_to=kw_date_to,
        total_expenses=round(total, 3),
        bill_count=count,
        vs_previous=ExpenseChange(
            expense_change_pct=_pct_change(total, prev_total),
            bill_count_change_pct=_pct_change(count, prev_count),
        ),
        top_vendors=vendors,
    )


# ── Payments (POS payment method breakdown) ───────────────────────────────────

@cached(ttl=300, key_fn=lambda odoo, period, date_from, date_to: ("payments", period, date_from, date_to))
async def get_payment_summary(
    odoo: OdooClient,
    period: str,
    date_from: str,  # UTC datetime string
    date_to: str,
) -> PaymentSummary:
    domain = [
        ["pos_order_id.state", "=", "done"],
        ["pos_order_id.date_order", ">=", date_from],
        ["pos_order_id.date_order", "<=", date_to],
    ]
    groups = await odoo.call(
        "pos.payment", "read_group",
        [domain, ["payment_method_id", "amount:sum"], ["payment_method_id"]],
        {"orderby": "amount desc", "lazy": False},
    )

    total = sum(float(g.get("amount", 0) or 0) for g in groups)

    methods: list[PaymentMethod] = []
    for g in groups:
        amt = float(g.get("amount", 0) or 0)
        mid_field = g.get("payment_method_id")
        if isinstance(mid_field, list):
            mid, mname = mid_field[0], mid_field[1]
        else:
            mid, mname = int(mid_field or 0), "Unknown"
        methods.append(PaymentMethod(
            method_id=mid,
            method_name=mname,
            amount=round(amt, 3),
            count=int(g.get("__count", 0)),
            pct=round(amt / total * 100, 1) if total else 0.0,
        ))

    return PaymentSummary(
        period=period,
        date_from=date_from[:10],
        date_to=date_to[:10],
        total_collected=round(total, 3),
        method_count=len(methods),
        methods=methods,
    )


# ── Vendor Bills ──────────────────────────────────────────────────────────────

@cached(ttl=300, key_fn=lambda odoo, period, kw_date_from, kw_date_to: ("vendor_bills", period, kw_date_from, kw_date_to))
async def get_vendor_bills(
    odoo: OdooClient,
    period: str,
    kw_date_from: str,  # YYYY-MM-DD Kuwait date
    kw_date_to: str,
) -> VendorBillsResponse:
    today_str = _now_kuwait().strftime("%Y-%m-%d")
    domain = [
        ["move_type", "=", "in_invoice"],
        ["state", "=", "posted"],
        ["invoice_date", ">=", kw_date_from],
        ["invoice_date", "<=", kw_date_to],
    ]
    bills_raw = await odoo.call(
        "account.move", "search_read",
        [domain],
        {
            "fields": [
                "id", "name", "partner_id", "invoice_date", "invoice_date_due",
                "amount_total", "amount_residual", "payment_state",
            ],
            "order": "invoice_date desc",
            "limit": 100,
        },
    )

    bills: list[VendorBill] = []
    total_billed = 0.0
    total_unpaid = 0.0

    for b in bills_raw:
        amt = float(b.get("amount_total", 0) or 0)
        residual = float(b.get("amount_residual", 0) or 0)
        total_billed += amt
        total_unpaid += residual

        due_raw = b.get("invoice_date_due")
        due_date: str | None = due_raw if isinstance(due_raw, str) and due_raw else None
        is_overdue = bool(
            due_date
            and due_date < today_str
            and b.get("payment_state") not in ("paid", "reversed")
        )

        pid_field = b.get("partner_id")
        vendor_name = pid_field[1] if isinstance(pid_field, list) else "Unknown"

        bills.append(VendorBill(
            move_id=b["id"],
            name=b.get("name", ""),
            vendor_name=vendor_name,
            invoice_date=b.get("invoice_date", ""),
            due_date=due_date,
            amount_total=round(amt, 3),
            amount_residual=round(residual, 3),
            payment_state=b.get("payment_state", "not_paid"),
            is_overdue=is_overdue,
        ))

    return VendorBillsResponse(
        period=period,
        date_from=kw_date_from,
        date_to=kw_date_to,
        total_billed=round(total_billed, 3),
        total_unpaid=round(total_unpaid, 3),
        bill_count=len(bills),
        bills=bills,
    )


# ── Cash Movement ─────────────────────────────────────────────────────────────

@cached(ttl=300, key_fn=lambda odoo, period, date_from, date_to, kw_date_from, kw_date_to: ("cash", period, date_from, date_to))
async def get_cash_movement(
    odoo: OdooClient,
    period: str,
    date_from: str,     # UTC datetime for POS
    date_to: str,
    kw_date_from: str,  # Kuwait date for account.payment
    kw_date_to: str,
) -> CashMovementResponse:
    pos_domain = [
        ["state", "=", "done"],
        ["date_order", ">=", date_from],
        ["date_order", "<=", date_to],
    ]
    pay_domain = [
        ["payment_type", "=", "outbound"],
        ["state", "=", "posted"],
        ["date", ">=", kw_date_from],
        ["date", "<=", kw_date_to],
    ]

    # Odoo groups pos.order by date_order:day using company timezone
    pos_groups, pay_groups = await asyncio.gather(
        odoo.call(
            "pos.order", "read_group",
            [pos_domain, ["date_order:day", "amount_total:sum"], ["date_order:day"]],
            {"orderby": "date_order asc", "lazy": False},
        ),
        odoo.call(
            "account.payment", "read_group",
            [pay_domain, ["date", "amount:sum"], ["date"]],
            {"orderby": "date asc", "lazy": False},
        ),
    )

    # Build date-keyed dicts
    inbound_by_date: dict[str, float] = {}
    for g in pos_groups:
        key = g.get("date_order:day", "")
        if isinstance(key, str) and key:
            date_key = key[:10]
            inbound_by_date[date_key] = round(float(g.get("amount_total", 0) or 0), 3)

    outbound_by_date: dict[str, float] = {}
    for g in pay_groups:
        key = g.get("date", "")
        if isinstance(key, str) and key:
            date_key = key[:10]
            outbound_by_date[date_key] = round(float(g.get("amount", 0) or 0), 3)

    all_dates = sorted(set(inbound_by_date) | set(outbound_by_date))
    entries = [
        CashFlowEntry(
            date=d,
            inbound=inbound_by_date.get(d, 0.0),
            outbound=outbound_by_date.get(d, 0.0),
        )
        for d in all_dates
    ]

    total_inbound = sum(e.inbound for e in entries)
    total_outbound = sum(e.outbound for e in entries)

    return CashMovementResponse(
        period=period,
        date_from=date_from[:10],
        date_to=date_to[:10],
        total_inbound=round(total_inbound, 3),
        total_outbound=round(total_outbound, 3),
        net=round(total_inbound - total_outbound, 3),
        entries=entries,
    )


# ── Customer Ledger (AR) ──────────────────────────────────────────────────────

@cached(ttl=180, key_fn=lambda odoo: ("customer_ledger",))
async def get_customer_ledger(odoo: OdooClient) -> CustomerLedgerResponse:
    today_str = _now_kuwait().strftime("%Y-%m-%d")
    domain = [
        ["move_type", "=", "out_invoice"],
        ["state", "=", "posted"],
        ["payment_state", "in", ["not_paid", "partial"]],
    ]
    overdue_domain = domain + [["invoice_date_due", "<", today_str]]

    groups, overdue_groups = await asyncio.gather(
        odoo.call(
            "account.move", "read_group",
            [domain, ["partner_id", "amount_residual:sum"], ["partner_id"]],
            {"orderby": "amount_residual desc", "limit": 50, "lazy": False},
        ),
        odoo.call(
            "account.move", "read_group",
            [overdue_domain, ["partner_id", "amount_residual:sum"], ["partner_id"]],
            {"lazy": False},
        ),
    )

    overdue_set = {
        g["partner_id"][0] if isinstance(g.get("partner_id"), list) else g.get("partner_id")
        for g in overdue_groups
    }

    customers: list[CustomerBalance] = []
    total_receivable = 0.0

    for g in groups:
        amt = float(g.get("amount_residual", 0) or 0)
        total_receivable += amt
        pid_field = g.get("partner_id")
        if isinstance(pid_field, list):
            pid, pname = pid_field[0], pid_field[1]
        else:
            pid, pname = int(pid_field or 0), "Unknown"
        customers.append(CustomerBalance(
            partner_id=pid,
            partner_name=pname,
            amount_due=round(amt, 3),
            invoice_count=int(g.get("__count", 0)),
            has_overdue=pid in overdue_set,
        ))

    total_overdue = sum(
        float(g.get("amount_residual", 0) or 0) for g in overdue_groups
    )

    return CustomerLedgerResponse(
        total_receivable=round(total_receivable, 3),
        total_overdue=round(total_overdue, 3),
        customer_count=len(customers),
        customers=customers,
    )


# ── Vendor Ledger (AP) ────────────────────────────────────────────────────────

@cached(ttl=180, key_fn=lambda odoo: ("vendor_ledger",))
async def get_vendor_ledger(odoo: OdooClient) -> VendorLedgerResponse:
    today_str = _now_kuwait().strftime("%Y-%m-%d")
    domain = [
        ["move_type", "=", "in_invoice"],
        ["state", "=", "posted"],
        ["payment_state", "in", ["not_paid", "partial"]],
    ]
    overdue_domain = domain + [["invoice_date_due", "<", today_str]]

    groups, overdue_groups = await asyncio.gather(
        odoo.call(
            "account.move", "read_group",
            [domain, ["partner_id", "amount_residual:sum"], ["partner_id"]],
            {"orderby": "amount_residual desc", "limit": 50, "lazy": False},
        ),
        odoo.call(
            "account.move", "read_group",
            [overdue_domain, ["partner_id", "amount_residual:sum"], ["partner_id"]],
            {"lazy": False},
        ),
    )

    overdue_set = {
        g["partner_id"][0] if isinstance(g.get("partner_id"), list) else g.get("partner_id")
        for g in overdue_groups
    }

    vendors: list[VendorBalance] = []
    total_payable = 0.0

    for g in groups:
        amt = float(g.get("amount_residual", 0) or 0)
        total_payable += amt
        pid_field = g.get("partner_id")
        if isinstance(pid_field, list):
            pid, pname = pid_field[0], pid_field[1]
        else:
            pid, pname = int(pid_field or 0), "Unknown"
        vendors.append(VendorBalance(
            partner_id=pid,
            partner_name=pname,
            amount_due=round(amt, 3),
            bill_count=int(g.get("__count", 0)),
            has_overdue=pid in overdue_set,
        ))

    total_overdue = sum(
        float(g.get("amount_residual", 0) or 0) for g in overdue_groups
    )

    return VendorLedgerResponse(
        total_payable=round(total_payable, 3),
        total_overdue=round(total_overdue, 3),
        vendor_count=len(vendors),
        vendors=vendors,
    )
