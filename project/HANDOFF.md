# Mohammadi Saree House — Agent Handoff

**Updated:** 2026-12-29 15:10 UTC

## Latest Claude response

# Milestone 3: Odoo discovery and read-only app design

**Status: draft for owner approval, 2026-12-29.** No application code or Odoo setting was changed, and no Odoo server was contacted. Findings come from Odoo source code, the shop's module source and the 5 December server inspection.

**Still missing:** `business_management_app_overview.pdf` isn't in the project or the usual folders on the development computer. Feature mapping and acceptance criteria follow the seven approved areas and stay provisional until it arrives.

## Main findings

1. **A new Odoo user can get manager rights by default.** Several installed modules add their manager group to Odoo's new-user template. The app's account must have its groups set explicitly and checked.
2. **Odoo's standard groups can't give read-only access to till payments.** A small custom group is needed.
3. **"Net Cash" on the dashboard is wrong.** It is sales minus vendor bills, not cash.
4. **Expenses are incomplete.** Company-paid expenses are missing, and stock purchases are mixed with running costs.
5. **Khata can use Odoo's own balances,** replacing about 75 lines of our calculation.
6. **Our Odoo client accepts any method,** including writes. Nothing sends a write today, but it needs a hard read-only limit.

## Deliverables

The detailed files are on the development computer and are not included in this handoff.

| # | Deliverable | File in `project/discovery/` |
|---|---|---|
| 1 | Sanitized export specification | `EXPORT_SPEC.md` |
| 2, 3 | Model, field and module inventory | `ODOO_DISCOVERY.md`, sections 1 and 2 |
| 4 | Feature-to-model mapping | `APP_DESIGN.md` |
| 5 | Read-only security group | `READONLY_ACCESS.md` |
| 6, 7 | API design and screen mapping | `APP_DESIGN.md` |
| 8 | Data gaps | `APP_DESIGN.md` |
| 9, 10 | Roadmap, tests and reconciliation | `APP_DESIGN.md` |

Items 2 and 3 are from source code. The export must confirm them against the real database.

## Export request, in short

- One closed week, Monday to Sunday in Kuwait time, taken from an offline, neutralized copy. Never from the live shop.
- 19 models, plus module versions, field definitions and Odoo's own control totals.
- 10 customers and 10 suppliers with full ledger history, and 13 awkward examples such as refunds, split payments and credit notes.
- IDs replaced consistently. Names, phone numbers, notes and barcodes removed. Amounts, dates and payment method names kept.
- The file is still confidential. Don't put it in Git or an AI chat.

## Proposed Odoo group, for approval

**Dashboard API (read only)** includes Odoo's read-only accounting group and adds:

| Change | Models | Detail |
|---|---|---|
| Read access | `pos.order`, `pos.order.line`, `pos.payment`, `pos.payment.method`, `stock.move` | Read only |
| Rule: see all expenses | `hr.expense`, `hr.expense.sheet` | This group, read only |
| Rule: block create, write, delete | `hr.expense`, `hr.expense.sheet`, `stock.move.line`, `product.document`, `procurement.group` | Global rule that affects only this group |

- The block is needed because Odoo lets every internal user change these records.
- **Risk:** the blocking rule is evaluated for all staff, so a mistake could stop their work. Test on a copy first.
- The account can still change its own settings and upload loose attachments. Other modules may allow more, which needs a check on the real database.

## Design

| Area | Odoo source | Endpoint |
|---|---|---|
| Dashboard | All below | `/summary` |
| Sales and salespeople | `pos.order` | `/sales`, `/sales/products`, `/sales/salespeople` |
| Cash and KNET | `pos.payment`, `account.payment` | `/money` |
| Stock purchases | Goods lines on supplier bills | `/expenses` |
| Running costs | Other bill lines, plus company-paid `hr.expense` | `/expenses` |
| Khata | `res.partner` balances, `account.move.line` history | `/khata/customers`, `/khata/suppliers`, `/khata/{partner_id}` |
| Products and stock | `product.product`, `stock.quant` | `/products` |
| PDF reports | Data already on screen | None |

Five tabs: Home, Sales, Money, Khata, Stock. PostgreSQL holds logins, tokens and settings only.

## Agents

| Agent | Result |
|---|---|
| Antigravity | Found that stock quantities need an extra read permission |
| Codex | Found the default manager-group risk and more records to block |
| Claude Sonnet | Mapped screens to endpoints; found the "Net Cash" error and fields whose removal would crash screens |
| Claude Haiku | Wrote acceptance criteria from the seven areas, because the PDF is missing |

**One correction to Haiku's criteria:** it leaves out change lines from cash received. They are negative amounts, so leaving them out would overstate cash.

## Unresolved

- Contents of the product PDF.
- Which payment method is KNET, and whether pay-later is used.
- Whether stock tracking is on, and whether goods bills always name a product.
- How to separate till cash put in or taken out from cash sales.

## Next steps

1. Owner supplies the PDF.
2. Owner approves the export specification and sends it to the Odoo administrator.
3. Owner approves the group for testing on a copy.
4. Finalize the design against the PDF and the export, then ask for approval to start coding.

*Publishing note: approval to send this report does not approve the export specification, the Odoo group or the app design. The report is pushed after this response ends, so delivery can't be confirmed here.*
