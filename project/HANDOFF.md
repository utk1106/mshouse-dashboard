# Mohammadi Saree House — Agent Handoff

**Updated:** 2026-12-29 17:18 UTC

## Latest Claude response

# Production Odoo discovery: first read-only pass

**Status, 2026-12-29: connected.** Login succeeded on the first attempt, and every field the app design needs exists. Under 60 small read-only requests were made. No Odoo records, permissions or application code were changed. Heavier counts are waiting until after shop hours.

## Connection

| Check | Result |
|---|---|
| Account | The owner's existing Odoo user, by the owner's decision. The `api-bridge` account is no longer planned |
| User type | Internal user, not a system administrator |
| Database | `prod`, confirmed by Odoo |
| Version | `18.0-20260421`, 97 modules installed |
| Sign-in method | `/web/session/authenticate` and `/web/dataset/call_kw` only |
| Credentials | In the local, Git-ignored configuration file. Never printed or logged |

## Models inspected

All were readable, with no permission errors and none of the needed fields missing:

`pos.order`, `pos.order.line`, `pos.payment`, `pos.payment.method`, `account.move`, `account.move.line`, `account.payment`, `account.bank.statement.line`, `hr.expense`, `hr.expense.sheet`, `res.partner`, `product.product`, `stock.quant`, `stock.location`, `hr.employee`.

- **Custom fields confirmed:** `sales_person_id` and `invoice_number` on till orders; `shipment_number` and `custom_label_price` on products; `pos_sales_person_id`, `pos_order_reference` and `company_rate` on accounting entries.
- **Custom modules confirmed:** `pos_kuwait_retail` 18.0.5.1.2, `vendor_bill_enhancement` 18.0.4.2.0, `direct_expense_post` 18.0.1.1, `pos_invoice_payment` 18.0.1.0.0 and `exchange_currency_rate` 18.0.1.1.0.

## Findings

1. **Odoo's Expenses app looks unused.** No expense records were visible, even with Expenses administrator rights.
2. **Running costs may not be in Odoo.** The latest 80 posted lines on its expense accounts, going back to September 2025, were all cash-difference adjustments. None were rent or salaries, though those could be under other accounts.
3. **Supplier bills look usable as stock purchases.** All of the latest 80 posted bill lines name a product.
4. **Payment methods are clear.**

| Method | Kind |
|---|---|
| Cash (two methods) | Cash |
| COD | Marked as cash in Odoo |
| KNET | Bank |
| LINK | Bank, same journal as KNET, so the app must separate them by method |
| Pending Balance | Pay-later |

5. **Small samples only:** stock tracking was on for three sampled products. Three sampled orders had no customer or cashier recorded.

## Access risk

The account has **manager rights over accounting, tills, stock, expenses, employees and products**. Odoo therefore wouldn't stop a mistaken write by the app. The app's Odoo client currently accepts any method. It needs a strict read-only limit before the app connects to production, with expense creation added later as the single exception.

## Files changed

- `scripts/odoo-discovery.py`: employee model added; test runs used a local stand-in only.
- `project/discovery/PRODUCTION_FINDINGS.md`: new.

Neither is committed.

## Unresolved

- Where running costs are recorded today.
- Whether COD money is received at the time of sale or later.
- How often a salesperson is recorded, and how much pay-later is used.
- How to separate till cash put in or taken out from cash sales.
- The product PDF, `business_management_app_overview.pdf`, is still missing.

## Next steps

1. After the shop closes, run the 7-day record counts, about 13 requests.
2. Finalize the dashboard data mapping for owner review. No application code changes before that review.
3. Add the read-only limit to the app's Odoo client, once approved.
4. Study expense creation on a test copy. The shop's one-click expense module posts straight to the accounts, so it shouldn't be tried on production.

*Publishing note: this report is pushed after this response ends, so delivery can't be confirmed here.*
