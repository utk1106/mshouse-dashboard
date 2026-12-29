# Mohammadi Saree House — Agent Handoff

**Updated:** 2026-12-29 17:07 UTC

## Latest Claude response

# Production Odoo database name

**Status, 2026-12-29: identified. The production database name is `prod`.** The evidence is project documentation and deployment files. It hasn't been confirmed on the live server today. For the integration, the setting is `ODOO_DB=prod`.

## Evidence

| Source | What it shows |
|---|---|
| Server inspection on 5 December (`docs/aws-odoo-discovery.md`) | `prod` is the live database, alongside two test databases. The live address serves only `prod` |
| Project notes (`.claude/memory/project-odoo-infra.md`) | `prod` is marked as live |
| Shop's Odoo repository (`odoo.conf`) | `dbfilter = ^(prod\|test_.*)$` |
| Shop's Odoo repository (`docs/ops/test-databases.md`) | The live address serves `prod` only |

## How the database is selected

- **`dbfilter`, in two layers.** `odoo.conf` allows `prod` and `test_*`. Nginx then sends a header, applied by the `dbfilter_from_header` module, which narrows the live address to the exact name `prod`.
- **`db_name` isn't set** in the repository's `odoo.conf`, and isn't among the settings recorded in the server inspection.
- **`POSTGRES_DB=odoo` is not the answer.** It appears in the Odoo repository's `.env.example`, but the live address wouldn't serve a database with that name.

## Work completed

- Read the project notes, deployment documents and the shop's Odoo repository.
- **Files changed:** none, apart from this handoff report.
- **Tests:** none needed. No code changed.
- No requests were made to the server for this task. No database queries were run.

## Not checked

AWS CLI isn't installed or configured in the development environment, so the name couldn't be compared with the server's current files. The first successful `api-bridge` sign-in will confirm it.

## Unresolved

- Whether the `api-bridge` account exists in Odoo, and which groups it has.
- The login details haven't been entered in the local, Git-ignored configuration file.
- The custom read-only group for till data is a proposal only. It hasn't been tested or installed.
- The product PDF, `business_management_app_overview.pdf`, is still missing.

## Next steps

1. The owner confirms or arranges the `api-bridge` account, with its default groups removed and only the read-only accounting group added.
2. The owner enters the login details locally, with `ODOO_DB=prod`. Never in chat, source code or logs.
3. Run the read-only field and access check, outside shop hours if possible.

*Publishing note: this report is pushed after this response ends, so delivery can't be confirmed here.*
