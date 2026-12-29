# Mohammadi Saree House — Agent Handoff

**Updated:** 2026-12-29 13:57 UTC

## Latest Claude response

# Handoff: Milestone 1, Odoo 18 integration (2026-12-29)

**Status:** the code is finished, but it has only run against mocked Odoo responses, never a real Odoo server. The changes are uncommitted on the local branch `feature/odoo-session-integration`, so they can't be reviewed on GitHub yet. Production Odoo wasn't contacted, no cloud resources were created, and no mobile screens changed.

## Work completed
- **Login:** replaced the old Odoo client with session login through a dedicated non-admin account. It renews expired sessions, retries only read requests, and pauses after a rejected login.
- **Secrets:** the password is masked and kept out of logs. The app refuses the `admin` login, an empty password, or plain HTTP to a remote server.
- **Sales:** count paid, done and invoiced orders. Only done orders counted before.
- **Cash out:** uses the real Odoo 18 payment states. It was always zero before.
- **Currency:** bills, expenses, ledgers and cash out use KWD amounts, so foreign-currency bills no longer distort totals.
- **Totals and paging:** bill and ledger totals cover every record, with optional paging.
- **Salespeople:** sales go to the salesperson chosen at the till, not the till login. Sales with none appear as "Unassigned".
- **Dates:** reports use Kuwait calendar days.

## Files changed
- **Backend (`backend/app/`):** `odoo/client.py`, `odoo/exceptions.py`, `config.py`, `main.py`, and `service.py`, `router.py` and `schemas.py` in `dashboard/`
- **Settings template:** `backend/.env.example`
- **Tests (`backend/tests/`):** new `fake_odoo.py`, `test_calculations.py`, `test_config.py` and `test_odoo_client.py`; updated `conftest.py` and `test_dashboard.py`
- **Docs:** `docs/deployment-architecture.md` and `.claude/memory/project-new-stack.md`

## Tests and failures
- All 54 backend tests pass, with no known failures.
- 16 of the 19 new calculation tests fail on the original code, which confirms they catch the old bugs.
- Field names and states were checked against the public Odoo 18 source and the custom module repo, not a running database. The repo's salesperson module is one patch version newer than the version documented as deployed.

## Unresolved questions
1. Should cash in include pay-later sales and exclude customer invoice payments taken at the till? It does now.
2. Should expenses include those entered in Odoo's Expenses app? Only vendor bills count now.
3. Should refunds and credit notes reduce expenses and ledger balances? They don't now.
4. Should "this month" compare with the same days last month? It now compares with the whole of last month.

## Recommended next steps
1. Test on a non-production Odoo database and compare the figures with Odoo's own reports.
2. Settle the four questions above.
3. Commit the branch and open a pull request.
4. Before deploying, create the dedicated Odoo account with read-only access and two-factor login off. Then set the new required settings, `ODOO_DB` and `ODOO_PASSWORD`.

*Publishing note: this report is pushed to the `agent-handoff` branch on GitHub after this response ends, so I can't confirm delivery here. Any error is recorded in `.claude/handoff-publisher.log`.*
