# Mohammadi Saree House — Agent Handoff

**Updated:** 2026-12-29 14:37 UTC

## Latest Claude response

# Odoo discovery report (draft for product owner approval, 2026-12-29)

**The scope can be met with a small read-only app on top of Odoo. Most of it needs no accounting logic of our own.** This draft is based on source code and the 5 December server inspection. Two inputs are missing, so parts of it are provisional. No application code was changed.

## What is missing

| Missing | Effect | Needed from the owner |
|---|---|---|
| `business_management_app_overview.pdf` | It isn't on the development computer. The mapping uses the six scope areas in the request. Claude Haiku's checklist hasn't started | The file |
| A non-production Odoo database | No sample records, permission checks or usage data | Access to a neutralized copy, or a sanitized export |

No Odoo server was contacted.

**Evidence labels**
- **Server:** seen on the server on 5 December (discovery document).
- **Code:** read in the shop's module repository, or in Odoo 18.0 source. For nine key files, field definitions were compared with the source from the deployed build's date. Seven were identical; the other two each had one small change, in fields this app does not use.
- **Database:** can only be confirmed on a real database.

## 1. Models and fields

Every field below is **Code**. "Calculated" fields are not stored, so Odoo can't sum them.

| Area | Model | Fields to read | Notes |
|---|---|---|---|
| Sales | `pos.order` | `date_order`, `state`, `amount_total`, `partner_id`, `session_id`, `account_move` | Count `paid`, `done`, `invoiced`. Refunds are negative orders |
| Salesperson | `pos.order` | `sales_person_id` | Added by `pos_kuwait_retail`. `employee_id` is the cashier; `user_id` is the login |
| Order lines | `pos.order.line` | `product_id`, `qty`, `price_subtotal_incl` | |
| Till payments | `pos.payment` | `pos_order_id`, `payment_method_id`, `amount`, `payment_date`, `is_change` | Each payment belongs to one order; an order can have several |
| Payment methods | `pos.payment.method` | `name`, `journal_id`, `is_cash_count` | No `journal_id` means pay-later. `type` is calculated, so don't filter on it. KNET's record is **Database** |
| Bills, invoices, credit notes | `account.move` | `move_type`, `state`, `payment_state`, `partner_id`, `invoice_date`, `invoice_date_due`, `amount_total_signed`, `amount_residual_signed`, `expense_sheet_id` | Types: `in_invoice`, `in_refund`, `out_invoice`, `out_refund`. The signed amounts are in company currency |
| Ledger entries | `account.move.line` | `partner_id`, `account_id`, `date`, `date_maturity`, `debit`, `credit`, `amount_residual`, `parent_state`, `reconciled` | The transaction history for a Khata |
| Other payments | `account.payment` | `payment_type`, `partner_type`, `state`, `date`, `amount_company_currency_signed`, `pos_payment_method_id`, `pos_session_id` | `pos_payment_method_id` is set only on payments Odoo creates from till takings |
| Expenses | `hr.expense` | `name`, `date`, `total_amount`, `payment_mode`, `state`, `employee_id`, `account_id`, `sheet_id` | |
| Expense reports | `hr.expense.sheet` | `state`, `payment_state`, `accounting_date`, `account_move_ids` | |
| Customers, suppliers | `res.partner` | `name`, `credit`, `debit`, `customer_rank`, `supplier_rank` | `credit` = owed to the shop, `debit` = owed by the shop. Calculated, but can be filtered |
| Products | `product.product` | `name`, `default_code`, `barcode`, `list_price`, `standard_price`, `qty_available`, `is_storable`, `shipment_number` | `qty_available` is calculated |
| Stock by location | `stock.quant` | `product_id`, `location_id`, `quantity`, `reserved_quantity` | Location names are **Database** |

**How expenses post (Code)**
- **Paid by the company:** creates a payment and journal entry, not a vendor bill. This is the default in the shop's one-click module.
- **Paid by an employee:** creates a vendor bill, linked through `expense_sheet_id`.

So the current Expenses screen leaves out company-paid expenses. Adding `hr.expense` to vendor bills without excluding linked bills would count employee-paid ones twice.

## 2. Installed modules

Odoo `18.0-20260421`, 97 modules installed (**Server**).

| Module | Server version | What it changes for the app |
|---|---|---|
| `pos_kuwait_retail` | 18.0.5.1.2 (repository has 18.0.5.1.3) | Salesperson, shipment number, label price |
| `vendor_bill_enhancement` | 18.0.4.2.0 | Posting a vendor bill adds stock and updates product cost |
| `exchange_currency_rate` | 18.0.1.1.0 | Manual exchange rate on foreign bills |
| `direct_expense_post` | not recorded | One-click company-paid expenses |
| `pos_invoice_payment` | 18.0.1.0.0 | Customers can pay invoices at the till, recorded in `account.payment` |
| `pos_restrict_product_stock` | 18.0.1.0.0 | Blocks sales of out-of-stock items |
| `sale_order_customer_filter` | 18.0.1.0 | Not relevant |
| `om_account_*`, `accounting_pdf_reports` | not recorded | Partner ledger, cash book, bank book and day book reports. Fully paid bills can show as `in_payment` |
| `muk_web_*` | various | Appearance only |

**Possible fault in the shop's Odoo, for its maintainer:** `pos_invoice_payment` totals till invoice payments using a state Odoo 18 doesn't have (`posted`) and leaves out `in_process`. The till closing screen may under-report them.

## 3. Feature mapping (provisional until the PDF arrives)

| Scope area | Odoo source | Today | Gap |
|---|---|---|---|
| Sales | `pos.order` | Works | |
| Cash and KNET | `pos.payment` by method | Partly | Pay-later is counted as collected |
| Salesperson performance | `sales_person_id` | Works | How often staff fill it in is **Database** |
| Vendor bills | `account.move` | Partly | Not on the dashboard; credit notes ignored; the app shows at most 100 |
| Expenses | `hr.expense` plus vendor bills | Partly | Company-paid expenses missing |
| Account balances | `account.move.line` by cash/bank account | Missing | |
| Money in and out | `pos.payment` plus `account.payment` where `pos_payment_method_id` is empty | Partly | Money in is sales value. Money out can count some till refunds twice |
| Customer and supplier Khata | `res.partner.credit`/`debit`, then `account.move.line` | Partly | No transaction history; totals differ from Odoo's |
| Products and stock | `product.product`, `stock.quant` | Partly | No price, barcode or location. Untracked products would show 0 |
| Supplier list | `res.partner` | Missing | |
| PDF reports | Same data as the screens | Missing | |

"Works" means checked against mocked data only, not a real database.

## 4. Data the app must own

- **Needed now, already built:** app logins and login tokens.
- **Small addition:** settings such as the low-stock level.
- **Only if the owner approves manual entry:** transactions typed into the app. Store them separately, label them "Manual", and never mix them into Odoo totals without saying so.

Everything else should be read from Odoo and not copied, apart from the existing short-term cache.

## 5. Not available from Odoo

- **Unknown until the database is checked:** which method is KNET, whether products have stock tracking on, how often a salesperson is set, whether pay-later and credit notes are used, and the stock location names.
- **Incomplete by design:** pay-later sales reach a customer's balance only after the till session closes.
- **Not found in any model reviewed:** who approved a business decision, notes made in the app, or cash handled outside Odoo.
- **PDF items with no Odoo source:** can't be listed without the PDF.

**Permission gap (Code).** Odoo has a read-only accounting group. The standard group that can read `pos.payment` can also change it. A truly read-only account for the app therefore needs a small custom access group in Odoo, which is a change the owner must approve. Expense visibility also needs checking on the database.

## 6. Simplified design

```
Phone app  →  FastAPI (login, field mapping, short cache)  →  Odoo (read only)
                     ↓
              PostgreSQL (app logins and settings only)
```

| Endpoint | Replaces |
|---|---|
| `GET /summary` | The seven calls the dashboard makes today |
| `GET /sales`, `/products/top`, `/salespeople` | Same as now |
| `GET /money?direction=in\|out` | `payments` and `cash-movement` |
| `GET /expenses`, `/vendor-bills` | Same, with corrected sources |
| `GET /khata/customers`, `/khata/suppliers` | Custom ledger calculation |
| `GET /khata/{partner_id}` | New: transaction history |
| `GET /products` | `inventory`, plus price, barcode and location |

**Simplifications**
- **Use Odoo's own balances for Khata.** This removes about 75 lines and handles credit notes, blocked invoices and unallocated payments the way Odoo does. Overdue flags would need a separate small query on `date_maturity`.
- **Create PDFs on the phone** from the data already on screen. Codex suggested reusing Odoo's PDF reports instead. That would need an Odoo address outside the two approved ones, and would run PDF generation on the live shop server.
- **Keep** the session login, secret handling and retry limits. Codex reviewed them and considers most of them real safety features.
- **Allow only read methods** in the Odoo client. It accepts any method today.

## 7. Minimal roadmap

1. **Confirm the facts.** Get the PDF and a non-production database, run the checks below, and finalize this report. No application code.
2. **Correct the figures.** Money in and out, expenses, pay-later, and Khata from Odoo balances. Add the read-only guard.
3. **Fill the main gaps.** Khata history, account balances, product details, one summary endpoint.
4. **PDF summaries** on the phone.
5. **Check and release.** Compare one closed week with Odoo's own reports before deployment.

Manual entries, standalone mode and other POS connectors stay out unless approved.

### Checks to run once a database is available
All use `search_read`, `read_group` or `fields_get` through the approved `call_kw` address.

1. `ir.module.module`: names, states and versions of installed modules (may need an administrator to export).
2. `fields_get` on each model in section 1.
3. `pos.payment.method`: all records, to identify Cash, KNET and pay-later.
4. `pos.order`: count by `state`, and with or without `sales_person_id`.
5. `account.move`: count by `move_type` and `payment_state`.
6. `hr.expense`: count by `payment_mode` and `state`.
7. `product.product`: count by `is_storable`; `stock.location`: names of internal locations.
8. `account.payment`: count by `payment_type`, `state`, and whether `pos_payment_method_id` is set.
9. Five recent records per model, with customer names and phone numbers removed.

## Agent contributions

| Agent | Status |
|---|---|
| Antigravity | Complete: field inventory with source lines |
| Codex | Complete: complexity review |
| Claude Sonnet | Complete: code inventory; found the company-paid expense gap |
| Claude Haiku | Not started: needs the PDF |

## Decisions for the owner

1. Which non-production source can we use: a neutralized test copy, or a sanitized export? A sanitized export is preferred, because test copies run on the same server as the live tills.
2. May a small read-only access group be added to Odoo for the app's account?
3. Is the first release read-only, or must the owner be able to add transactions? Read-only is suggested.
4. Should "expenses" mean running costs only, or stock purchases (vendor bills) as well?

*Publishing note: this report is pushed to the `agent-handoff` branch after this response ends, so delivery can't be confirmed here.*
