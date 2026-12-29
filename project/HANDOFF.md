# Mohammadi Saree House — Agent Handoff

**Updated:** 2026-12-29 15:30 UTC

## Latest Claude response

# Production Odoo discovery: connection readiness

**Status, 2026-12-29: not connected yet, login details needed.** The production Odoo server is reachable, but the development computer has no Odoo login details. No live models were inspected and no live fields were discovered. The only request to production was one load of the public login page. No application code, Odoo records or permissions were changed.

The product owner has approved connecting to production for read-only discovery.

## Connection status

| Check | Result |
|---|---|
| Server and HTTPS | Working: login page loads, certificate valid |
| Sign-in method in our code | Correct: only `/web/session/authenticate` and `/web/dataset/call_kw` |
| Password handling in our code | Password is masked, HTTPS is required and the `admin` login is refused |
| Login details | **Missing:** the local, Git-ignored configuration file doesn't exist |
| `api-bridge` account in Odoo | **Unknown:** can't be checked without signing in. No project document confirms it was created |

## What is needed

1. **The `api-bridge` account.** If it doesn't exist, the Odoo administrator must create it.
   - **Groups:** remove the default groups, which can include manager rights. Give it only Odoo's read-only accounting group.
   - **Sign-in:** a strong, unique password. The client can't sign in with two-factor authentication on.
2. **The login details,** entered by the owner in the local configuration file. Never in chat, source code or logs.
3. **The Odoo version and installed modules list,** exported by an administrator. Only administrators can read the modules list.

## What that account could read

Based on Odoo's source code. The first run will confirm it.

| Data | Read-only accounting group | Also needs the custom read-only group |
|---|---|---|
| Bills, invoices, Khata, other payments | Yes | |
| Customers, suppliers, products, stock by location | Yes | |
| Till orders, till payments, payment methods | | Yes |
| All staff expenses, total stock per product | | Yes |

**Payment methods and sales have to wait for the custom group.** Odoo's standard till group would open them, but it also allows changes, so it isn't recommended. The custom group should be tested on a copy before an administrator installs it.

## Work completed

Added `scripts/odoo-discovery.py`, separate from the app. It isn't committed.

- It sends one small request at a time and refuses any method or model outside a fixed read-only list.
- It prints field names, record counts and payment method names, but no customer details, amounts or passwords.
- **Tested** against a local stand-in only, including refused access, a wrong password and blocked write attempts. It hasn't run against real Odoo.

## Unresolved gaps

- Whether `api-bridge` exists, and which groups it has.
- The custom read-only group is a proposal only. It hasn't been approved for installation, tested or installed.
- Which payment method is KNET, whether pay-later is used, whether stock tracking is on, and whether goods bills always name a product.
- The product PDF, `business_management_app_overview.pdf`, is still missing.

## Next steps

1. The owner provides the account and enters the login details locally.
2. Run the field and access check, about 30 small requests, then the 7-day record counts, about 13. Outside shop hours is best.
3. After testing on a copy, an administrator installs the custom group. Then inspect sales and payments.
4. Map the real fields to the app features and recommend the simplest implementation for review. No application code changes before that review.

*Publishing note: this report is pushed after this response ends, so delivery can't be confirmed here.*
