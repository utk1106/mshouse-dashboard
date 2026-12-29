# Mohammadi Saree House — Agent Handoff

**Updated:** 2026-12-29 14:17 UTC

## Latest Claude response

# Handoff: consolidated agent report, Odoo 18 integration (2026-12-29)

**The Odoo integration isn't ready for a test against a real database.** The code passes its 54 tests, but three dashboard definitions are wrong or undecided, and nothing yet stops a test run from pointing at production.

The changes reviewed are uncommitted on the local branch `feature/odoo-session-integration`, so they can't be viewed on GitHub yet. No agent connected to Odoo or changed application code. "Checked" means Claude Opus compared the claim with the code or the public Odoo 18.0 source while consolidating.

## Report completeness

| Agent | Task | Complete? | Limits |
|---|---|---|---|
| Codex | Code review | Yes | Ran no tests |
| Antigravity | Odoo 18 payment research | Yes | Used web search results; could not open the Odoo source |
| Claude Sonnet | Test audit | Yes | Ran the 54 tests and its own probe scripts |
| Claude Haiku | Business definitions | Yes | Read the code only |

## Findings

### Fix before trusting the figures
1. **Blocked invoices are missing from the ledgers (Codex, Medium; checked).** Odoo 18 lets a user mark an unpaid invoice as `blocked`. The ledgers count only `not_paid` and `partial`, so blocked balances drop out of the receivable, payable and overdue totals. Blocked vendor bills are also never flagged overdue. No test covers this.
2. **Cash in is sales value, not money received (Haiku, Sonnet, Antigravity; checked).** It includes pay-later sales and leaves out invoice payments taken at the till.
3. **Credit notes are ignored (Haiku, Sonnet; checked).** Expenses and both ledgers are overstated when one exists.
4. **"This month" is compared with the whole of last month (Haiku, Sonnet; checked).** With identical daily sales, 2 December shows -93.3%.

### Smaller issues (Sonnet)
- Cash out includes every outgoing payment, customer refunds included, though the code describes it as vendor payments (checked).
- Top-product percentages are shares of the listed products, not of all sales (checked).
- Payment counts include change given, though the amounts are right.
- Services sold at the till can show as out of stock.
- Today's part-day figures are compared with a full day (checked).

### Antigravity's Odoo 18 compatibility concerns

| Concern | Result |
|---|---|
| Payments have their own states: draft, in process, paid, canceled, rejected | Confirmed. The code already uses them |
| `blocked` is a valid invoice payment state | Confirmed. Supports Codex's finding |
| A payment can exist without a journal entry, leaving the bill showing as unpaid | Plausible. Cash out could then include a payment whose bill still shows as owed. Depends on journal setup |
| Change is stored as a separate negative payment line | Confirmed. Keep those lines when summing cash |
| Pay-later payment lines are not money received | Confirmed. That method type has no journal |
| Internal-transfer pairing was removed | Partly wrong. The checkbox is gone, but the `paired_internal_transfer_payment_id` field is still in the 18.0 source |
| Early Odoo 18 builds mislinked grouped payments | Not checked. The code doesn't use that link |
| How Expenses-app entries are posted | Unresolved. Its sources conflicted |

## Disagreements

| Topic | Positions | Assessment |
|---|---|---|
| Readiness | Codex: one Medium finding. Sonnet: not ready, five must-do items | Sonnet's view is safer. Codex reviewed the code and ran no tests; Sonnet reproduced wrong figures |
| Week comparison | Haiku: compares with a full previous week. Sonnet: only today's part-day is unfair | Haiku is wrong. The code compares Monday to today with the same weekdays last week (checked) |
| Customer refunds | Haiku: show as cash out. Antigravity: subtract from money received | Net cash is the same either way. Owner's choice |
| Date for cash in | Haiku: till session date. The code uses order date | Suggest the payment's own date, which Odoo stores |

## Risks
- **Double counting when cash in is fixed (found while consolidating; checked).** Closing a till makes Odoo create its own payment records for some takings. Adding all incoming payments to till payments would count those twice. The till-session field can't separate them, because the custom invoice-payment module sets it too.
- **Filtering by payment type.** Antigravity suggests filtering on the method's type, but Odoo calculates that field instead of storing it. Filter on whether the method has a journal.
- **Pointing at production (Sonnet; checked).** Settings accept a production database name, and the client allows write calls.
- **Load on the live shop (Sonnet).** The test database shares a server with production, and identical simultaneous requests aren't merged.

## Missing evidence
- No figure has been compared with a real Odoo report.
- The salesperson field and the dedicated Odoo account's permissions are untested on a real database.
- It isn't known whether the shop uses pay-later, credit notes, blocked invoices or the Expenses app, or how its bank journals are set up.
- Four of the ten dashboard endpoints have no web-level tests: expenses, payments, vendor bills and cash movement.

## Recommended next steps
1. **Owner decisions.** Suggested definitions:
   - **Cash in:** money received at the till, excluding pay-later, plus customer invoice payments, each counted once.
   - **Expenses:** vendor bills minus vendor credit notes. Add Expenses-app entries once their posting is understood.
   - **Ledgers:** subtract credit notes.
   - **Month:** compare with the same days last month.
2. **Fix blocked invoices** and add a test. This needs no business decision.
3. **Add safety guards:** refuse production in test runs, allow only read calls, and keep live tests opt-in.
4. **Commit the branch,** including the new test files, which aren't in Git yet.
5. **Implement the agreed definitions** with tests, including one for double counting.
6. **Test on a non-production database after shop hours,** one request at a time, and compare a closed period with Odoo's own reports.

*Publishing note: this report is pushed to the `agent-handoff` branch after this response ends, so delivery can't be confirmed here. The individual agent reports are not included and stay on the local machine.*
