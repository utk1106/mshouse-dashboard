---
name: project-odoo-infra
description: "Mohammadi Saree House Odoo POS infrastructure — EC2, Docker, Odoo 18, PostgreSQL 16 on AWS ap-south-1"
metadata: 
  node_type: memory
  type: project
  originSessionId: 3cdb1178-eda0-4191-91d0-4ce5c1ff31d2
---

Odoo 18.0 POS for Mohammadi Saree House (Kuwait retail clothing), running on AWS EC2 `t3.small` (ap-south-1a). Instance `i-02890e8ceb197581e`, public Elastic IP `13.206.45.197`, domain `erp.mohammadisareehouse.com`. GitHub: `github.com/quibler/mohammadisareehouse-odoo`, deployed to `/opt/odoo/` on EC2.

**Stack:** Docker Compose — `odoo:18.0` + `postgres:16-alpine` behind nginx + Let's Encrypt. Odoo ports bound to `127.0.0.1` only (not public). Data in `/opt/odoo-data/` (1.8 GB).

**Databases:** `prod` (332 MB, live), `test_qa`, `testing`. 97 modules installed, 12 custom/third-party.

**Backups:** Nightly Odoo `db dump` → S3 `mdsaree-odoo-backups-dr` (ap-southeast-1, cross-region). 60-day lifecycle. Last checked 2026-12-05.

**Credentials:** SSM Parameter Store `/odoo/prod/{admin_user_password,db_password,master_password}`. Never hardcode.

**Key constraint:** POS is live during business hours — restart = interrupted sales. Changes need a maintenance window.

**Security note:** 2026-08-27 cryptominer compromise via `/xmlrpc/2/db`. Nginx now hard-404s `/xmlrpc*`, `/jsonrpc`, `/web/database/*`. Never reopen these paths.

**Integration API:** JSON-RPC at `/web/dataset/call_kw`. XML-RPC blocked. FastAPI service must be on a separate EC2 — t3.small RAM is too tight to co-locate.

**Why:** Full discovery report in `docs/aws-odoo-discovery.md`.
**How to apply:** Every infrastructure or integration suggestion must account for POS liveness, 2 GB RAM limit, and blocked XML-RPC paths.
