from datetime import datetime
from typing import Annotated, Literal

import pytz
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.auth.dependencies import get_current_owner
from app.auth.models import OwnerUser
from app.dashboard import service
from app.dashboard.schemas import (
    CashMovementResponse,
    CustomerLedgerResponse,
    ExpenseSummary,
    InventoryResponse,
    PaymentSummary,
    SalesSummary,
    SalespersonResponse,
    TopProductsResponse,
    VendorBillsResponse,
    VendorLedgerResponse,
)
from app.dashboard.service import KUWAIT_TZ, _to_utc_range, resolve_period
from app.odoo.client import OdooClient, get_odoo
from app.odoo.exceptions import OdooConnectionError, OdooError

router = APIRouter()

PeriodParam = Literal["today", "yesterday", "week", "last_week", "month", "last_month"]

_ODOO_DT_FMT = "%Y-%m-%d %H:%M:%S"


def _resolve_dates(
    period: PeriodParam | None,
    date_from: str | None,
    date_to: str | None,
) -> tuple[str, str, str]:
    """
    Returns (period_label, utc_from, utc_to).
    Either `period` or both `date_from` + `date_to` must be provided.
    """
    if period:
        df_kw, dt_kw, _, _ = resolve_period(period)
        utc_from, utc_to = _to_utc_range(df_kw, dt_kw)
        return period, utc_from, utc_to

    if date_from and date_to:
        try:
            df = KUWAIT_TZ.localize(datetime.strptime(date_from, "%Y-%m-%d"))
            dt = KUWAIT_TZ.localize(
                datetime.strptime(date_to, "%Y-%m-%d").replace(hour=23, minute=59, second=59)
            )
        except ValueError:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "date_from / date_to must be YYYY-MM-DD")
        utc_from, utc_to = _to_utc_range(df, dt)
        return "custom", utc_from, utc_to

    raise HTTPException(
        status.HTTP_422_UNPROCESSABLE_ENTITY,
        "Provide either `period` or both `date_from` and `date_to`",
    )


def _handle_odoo_error(exc: OdooError) -> HTTPException:
    if isinstance(exc, OdooConnectionError):
        return HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Odoo is unreachable")
    return HTTPException(status.HTTP_502_BAD_GATEWAY, f"Odoo error: {exc}")


@router.get("/sales", response_model=SalesSummary)
async def sales_summary(
    period: Annotated[PeriodParam | None, Query()] = None,
    date_from: Annotated[str | None, Query(description="YYYY-MM-DD, Kuwait time")] = None,
    date_to: Annotated[str | None, Query(description="YYYY-MM-DD, Kuwait time")] = None,
    odoo: OdooClient = Depends(get_odoo),
    _owner: OwnerUser = Depends(get_current_owner),
):
    period_label, utc_from, utc_to = _resolve_dates(period, date_from, date_to)
    try:
        return await service.get_sales_summary(odoo, period_label, utc_from, utc_to)
    except OdooError as exc:
        raise _handle_odoo_error(exc)


@router.get("/products/top", response_model=TopProductsResponse)
async def top_products(
    period: Annotated[PeriodParam | None, Query()] = None,
    date_from: Annotated[str | None, Query()] = None,
    date_to: Annotated[str | None, Query()] = None,
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
    odoo: OdooClient = Depends(get_odoo),
    _owner: OwnerUser = Depends(get_current_owner),
):
    period_label, utc_from, utc_to = _resolve_dates(period, date_from, date_to)
    try:
        return await service.get_top_products(odoo, period_label, utc_from, utc_to, limit)
    except OdooError as exc:
        raise _handle_odoo_error(exc)


@router.get("/inventory", response_model=InventoryResponse)
async def inventory(
    low_stock_threshold: Annotated[int, Query(ge=0, le=100)] = 5,
    odoo: OdooClient = Depends(get_odoo),
    _owner: OwnerUser = Depends(get_current_owner),
):
    try:
        return await service.get_inventory(odoo, low_stock_threshold)
    except OdooError as exc:
        raise _handle_odoo_error(exc)


@router.get("/salesperson", response_model=SalespersonResponse)
async def salesperson_performance(
    period: Annotated[PeriodParam | None, Query()] = None,
    date_from: Annotated[str | None, Query()] = None,
    date_to: Annotated[str | None, Query()] = None,
    odoo: OdooClient = Depends(get_odoo),
    _owner: OwnerUser = Depends(get_current_owner),
):
    period_label, utc_from, utc_to = _resolve_dates(period, date_from, date_to)
    try:
        return await service.get_salesperson_performance(odoo, period_label, utc_from, utc_to)
    except OdooError as exc:
        raise _handle_odoo_error(exc)


def _resolve_kw_dates(
    period: PeriodParam | None,
    date_from: str | None,
    date_to: str | None,
) -> tuple[str, str, str]:
    """Returns (period_label, kw_date_from, kw_date_to) — Kuwait Date strings for Date fields."""
    if period:
        df_kw, dt_kw, _, _ = resolve_period(period)
        return period, df_kw.strftime("%Y-%m-%d"), dt_kw.strftime("%Y-%m-%d")
    if date_from and date_to:
        try:
            datetime.strptime(date_from, "%Y-%m-%d")
            datetime.strptime(date_to, "%Y-%m-%d")
        except ValueError:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "date_from / date_to must be YYYY-MM-DD")
        return "custom", date_from, date_to
    raise HTTPException(
        status.HTTP_422_UNPROCESSABLE_ENTITY,
        "Provide either `period` or both `date_from` and `date_to`",
    )


@router.get("/expenses", response_model=ExpenseSummary)
async def expense_summary(
    period: Annotated[PeriodParam | None, Query()] = None,
    date_from: Annotated[str | None, Query(description="YYYY-MM-DD, Kuwait time")] = None,
    date_to: Annotated[str | None, Query(description="YYYY-MM-DD, Kuwait time")] = None,
    odoo: OdooClient = Depends(get_odoo),
    _owner: OwnerUser = Depends(get_current_owner),
):
    # account.move.invoice_date is a Date field (not Datetime), stored in company timezone.
    # Pass Kuwait date strings directly — no UTC conversion needed.
    if period:
        df_kw, dt_kw, _, _ = resolve_period(period)
        kw_date_from = df_kw.strftime("%Y-%m-%d")
        kw_date_to = dt_kw.strftime("%Y-%m-%d")
        period_label = period
    elif date_from and date_to:
        try:
            datetime.strptime(date_from, "%Y-%m-%d")
            datetime.strptime(date_to, "%Y-%m-%d")
        except ValueError:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "date_from / date_to must be YYYY-MM-DD")
        kw_date_from, kw_date_to, period_label = date_from, date_to, "custom"
    else:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_ENTITY,
            "Provide either `period` or both `date_from` and `date_to`",
        )
    try:
        return await service.get_expense_summary(odoo, period_label, kw_date_from, kw_date_to)
    except OdooError as exc:
        raise _handle_odoo_error(exc)


@router.get("/payments", response_model=PaymentSummary)
async def payment_summary(
    period: Annotated[PeriodParam | None, Query()] = None,
    date_from: Annotated[str | None, Query(description="YYYY-MM-DD, Kuwait time")] = None,
    date_to: Annotated[str | None, Query(description="YYYY-MM-DD, Kuwait time")] = None,
    odoo: OdooClient = Depends(get_odoo),
    _owner: OwnerUser = Depends(get_current_owner),
):
    period_label, utc_from, utc_to = _resolve_dates(period, date_from, date_to)
    try:
        return await service.get_payment_summary(odoo, period_label, utc_from, utc_to)
    except OdooError as exc:
        raise _handle_odoo_error(exc)


@router.get("/vendor-bills", response_model=VendorBillsResponse)
async def vendor_bills(
    period: Annotated[PeriodParam | None, Query()] = None,
    date_from: Annotated[str | None, Query(description="YYYY-MM-DD, Kuwait time")] = None,
    date_to: Annotated[str | None, Query(description="YYYY-MM-DD, Kuwait time")] = None,
    odoo: OdooClient = Depends(get_odoo),
    _owner: OwnerUser = Depends(get_current_owner),
):
    period_label, kw_date_from, kw_date_to = _resolve_kw_dates(period, date_from, date_to)
    try:
        return await service.get_vendor_bills(odoo, period_label, kw_date_from, kw_date_to)
    except OdooError as exc:
        raise _handle_odoo_error(exc)


@router.get("/cash-movement", response_model=CashMovementResponse)
async def cash_movement(
    period: Annotated[PeriodParam | None, Query()] = None,
    date_from: Annotated[str | None, Query(description="YYYY-MM-DD, Kuwait time")] = None,
    date_to: Annotated[str | None, Query(description="YYYY-MM-DD, Kuwait time")] = None,
    odoo: OdooClient = Depends(get_odoo),
    _owner: OwnerUser = Depends(get_current_owner),
):
    period_label, utc_from, utc_to = _resolve_dates(period, date_from, date_to)
    _, kw_date_from, kw_date_to = _resolve_kw_dates(period, date_from, date_to)
    try:
        return await service.get_cash_movement(odoo, period_label, utc_from, utc_to, kw_date_from, kw_date_to)
    except OdooError as exc:
        raise _handle_odoo_error(exc)


@router.get("/ledger/customers", response_model=CustomerLedgerResponse)
async def customer_ledger(
    odoo: OdooClient = Depends(get_odoo),
    _owner: OwnerUser = Depends(get_current_owner),
):
    try:
        return await service.get_customer_ledger(odoo)
    except OdooError as exc:
        raise _handle_odoo_error(exc)


@router.get("/ledger/vendors", response_model=VendorLedgerResponse)
async def vendor_ledger(
    odoo: OdooClient = Depends(get_odoo),
    _owner: OwnerUser = Depends(get_current_owner),
):
    try:
        return await service.get_vendor_ledger(odoo)
    except OdooError as exc:
        raise _handle_odoo_error(exc)
