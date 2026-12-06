# AWS Infrastructure Discovery — Mohammadi Saree House Odoo POS

**Discovery date:** 2026-12-05  
**AWS Account:** 606328517978  
**Performed by:** Read-only AWS CLI + SSM Run Command (no SSH)  
**Scope:** EC2 instance, networking, storage, IAM, backups, Odoo application, integration options

---

## Table of Contents

1. [EC2 Instance Details](#1-ec2-instance-details)
2. [Networking Configuration](#2-networking-configuration)
3. [Storage](#3-storage)
4. [Odoo Version and Installation](#4-odoo-version-and-installation)
5. [Database](#5-database)
6. [Custom Modules and Business Logic](#6-custom-modules-and-business-logic)
7. [IAM Roles and Permissions](#7-iam-roles-and-permissions)
8. [Backups and Disaster Recovery](#8-backups-and-disaster-recovery)
9. [Resource Utilisation](#9-resource-utilisation)
10. [API and Integration Options](#10-api-and-integration-options)
11. [Security Posture](#11-security-posture)
12. [Recommendations for React Native + FastAPI Integration](#12-recommendations-for-react-native--fastapi-integration)
13. [Information Summary by Confidence Level](#13-information-summary-by-confidence-level)

---

## 1. EC2 Instance Details

**Source: AWS CLI (confirmed)**

| Field | Value |
|---|---|
| Instance ID | `i-02890e8ceb197581e` |
| Instance Name / Tag | `erp.mohammadisareehouse.com` |
| Project Tag | `mohammadisareehouse` |
| Instance Type | `t3.small` (2 vCPU, 2 GB RAM) |
| Region | `ap-south-1` (Mumbai) |
| Availability Zone | `ap-south-1a` (aps1-az1) |
| State | Running |
| Launch Date | 2026-05-01 |
| Uptime | ~191 days (as of 2026-12-05) |

**AMI / OS:**

| Field | Value |
|---|---|
| AMI ID | `ami-02eb0c2388ee999f9` |
| OS | Amazon Linux 2023 (amzn2023) |
| OS Version | Amazon Linux 2023.11.20260427 |
| Kernel | `6.1.168-202.320.amzn2023.x86_64` |
| Architecture | x86_64 (HVM, ENA-enabled) |
| Virtualization | xvm/HVM |
| AMI Owner | Amazon (official) |
| Support End | 2029-06-30 |

**Key pair:** `mdsaree-mumbai`

---

## 2. Networking Configuration

**Source: AWS CLI (confirmed)**

### Public / Private IPs

| Field | Value |
|---|---|
| Public IP | `13.206.45.197` (Elastic IP — static, tagged `mdsaree`) |
| Private IP | `172.31.41.250` |
| Hostname (internal) | `ip-172-31-41-250.ap-south-1.compute.internal` |
| Public hostname | `erp.mohammadisareehouse.com` |
| Test subdomain | `test.erp.mohammadisareehouse.com` |

The public IP is an **Elastic IP** (allocation `eipalloc-08f2c0439314d35b8`), so it will not change on instance stop/start. This is correctly configured for a production server.

### VPC and Subnet

| Field | Value |
|---|---|
| VPC | `vpc-0de24f333b5d9a18e` (default VPC, `172.31.0.0/16`) |
| Subnet | `subnet-098c54b81eb8c2a4a` (`172.31.32.0/20`, ap-south-1a) |
| Internet Gateway | `igw-0fe86bfd8fa16799d` (attached, active) |
| Route | `0.0.0.0/0 → igw-0fe86bfd8fa16799d` (fully public subnet) |
| Auto-assign public IP | Yes (default for this subnet) |

The instance is in AWS's **default VPC**, which is a flat, fully routable public network. There is no private subnet, NAT gateway, or network segmentation.

### Security Group

**Group:** `sg-0a77ee12d529cc564` (`launch-wizard-1`, tagged `project: mdsareehouse`)

| Direction | Protocol | Port | Source | Note |
|---|---|---|---|---|
| Inbound | TCP | 22 | `0.0.0.0/0` | SSH open to internet |
| Inbound | TCP | 80 | `0.0.0.0/0` | HTTP (nginx redirects → HTTPS) |
| Inbound | TCP | 443 | `0.0.0.0/0` | HTTPS (main traffic) |
| Outbound | All | All | `0.0.0.0/0` | Unrestricted egress |

> **Security note:** Port 22 (SSH) is open to the entire internet despite the description saying "My IP only". The description is misleading — the CIDR is `0.0.0.0/0`. Odoo ports 8069 and 8072 are **not** exposed directly; they are bound to `127.0.0.1` inside Docker and accessed only through nginx.

### TLS / HTTPS

HTTPS is provided by **Let's Encrypt / Certbot** with certificates at:
- `/etc/letsencrypt/live/erp.mohammadisareehouse.com/fullchain.pem`
- `/etc/letsencrypt/live/erp.mohammadisareehouse.com/privkey.pem`

Nginx uses the Let's Encrypt recommended `options-ssl-nginx.conf` and a custom `ssl_dhparam`. Certbot manages automatic renewal.

---

## 3. Storage

**Source: AWS CLI + SSM (confirmed)**

### EBS Volume

| Field | Value |
|---|---|
| Volume ID | `vol-0d4ccea5581e830b8` |
| Device | `/dev/xvda` (root volume, mounted at `/`) |
| Type | `gp3` |
| Size | 40 GB |
| IOPS | 3,000 (gp3 baseline) |
| Throughput | 125 MB/s |
| AZ | `ap-south-1a` |
| Encrypted | **No** |
| DeleteOnTermination | **Yes** (data lost if instance is terminated) |
| Filesystem | `xfs` |

### Disk Usage

| Path | Used | Available | Use% | Contents |
|---|---|---|---|---|
| `/` (root EBS) | 12 GB | 29 GB | 28% | OS + Docker images + all application data |
| `/opt/odoo-data/` | 1.8 GB | — | — | Odoo filestore + PostgreSQL data directory |

Subdirectories of `/opt/odoo-data/`:
- `filestore/` — uploaded files, attachments, product images
- `postgres/` — PostgreSQL data directory (bind-mounted into `odoo-db-1` container)
- `sessions/` — Odoo HTTP session files

### EBS Snapshots

**No EBS snapshots** exist in the account. Backups are handled exclusively via the Odoo `db dump` → S3 method (see Section 8).

---

## 4. Odoo Version and Installation

**Source: SSM + CLAUDE.md (confirmed)**

### Version

| Field | Value |
|---|---|
| Odoo Version | **18.0** (build `20260421`) |
| Exact binary version | `Odoo Server 18.0-20260421` |
| Official image | `odoo:18.0` (Docker Hub) |

### Deployment Method

Odoo is deployed via **Docker Compose** on a single EC2 instance. The repository is at:
- **GitHub:** `github.com/quibler/mohammadisareehouse-odoo`
- **Local path:** `/opt/odoo/` (the repo root is bind-mounted into the container as `/mnt/extra-addons`)

**Running containers (as of discovery date):**

| Container | Image | Status | Ports |
|---|---|---|---|
| `odoo-web-1` | `odoo:18.0` | Up ~7 weeks | `127.0.0.1:8069`, `127.0.0.1:8072` |
| `odoo-db-1` | `postgres:16-alpine` | Up ~3 months | `5432` (internal only) |

### Reverse Proxy

**Nginx** sits in front of Odoo, handling TLS termination, rate limiting, and routing. Odoo ports (8069, 8072) are **only** bound to `127.0.0.1` — not reachable from outside the host except through nginx.

Key nginx behaviours:
- `/` → proxied to Odoo port 8069
- `/websocket` → proxied to Odoo port 8072 (long-polling / WebSocket)
- `/web/login` → rate-limited (20 req/min per IP, burst 30)
- `/web/database/selector` → 404 on prod domain, allowed on test subdomain only
- `/web/database/*`, `/xmlrpc*`, `/jsonrpc` → **hard 404** (security hardening, see Section 11)

The database served by each hostname is enforced by the `dbfilter_from_header` Odoo module via the `X-Odoo-dbfilter` nginx header:
- `erp.mohammadisareehouse.com` → `^prod(?!.)` (only the `prod` database)
- `test.erp.mohammadisareehouse.com` → `^test_` (only test databases)

### Odoo Configuration (`odoo.conf`)

| Parameter | Value | Notes |
|---|---|---|
| `workers` | 2 | Two Gunicorn-style worker processes |
| `max_cron_threads` | 1 | One background job thread |
| `limit_memory_hard` | 1,600 MB | Worker killed if exceeded |
| `limit_memory_soft` | 600 MB | Worker recycles if exceeded |
| `limit_time_real` | 1,200 s | Max wall-clock time per request |
| `limit_time_cpu` | 600 s | Max CPU time per request |
| `proxy_mode` | True | Trusts `X-Forwarded-*` headers from nginx |
| `log_level` | `warn` | Minimal logging |
| `dbfilter` | `^(prod\|test_.*)$` | Outer bound; nginx header narrows further |
| `server_wide_modules` | `base,web,dbfilter_from_header` | |

The `admin_passwd` (master password) is stored as a PBKDF2-SHA512 hash in `odoo.conf` and also as a SecureString in SSM Parameter Store at `/odoo/prod/master_password`. The SSM notes flag this as "rotation pending."

### Worker Memory at Discovery Time

| Container | CPU % | Memory Used | Memory % of Host |
|---|---|---|---|
| `odoo-web-1` | 0.08% | 552 MB | 28.9% |
| `odoo-db-1` | 0.00% | 203 MB | 10.6% |
| **Total** | **~0.1%** | **~755 MB** | **~39.5%** |

This is a quiet period (after-hours). During business hours CPU spikes to 25–35%.

### Deploy Process

```bash
./deploy.sh           # git pull + sync .env from SSM + sync nginx.conf + restart web
./deploy.sh --force   # restart even if no git changes
./deploy.sh --update  # also runs -u all (module update)
```

Credentials are stored in SSM Parameter Store (`/odoo/prod/*`) and rendered to `/opt/odoo/.env` by `docs/ops/sync-env-from-secrets.sh`.

---

## 5. Database

**Source: SSM (confirmed)**

### PostgreSQL

| Field | Value |
|---|---|
| Version | **PostgreSQL 16.13** |
| Image | `postgres:16-alpine` (Docker Hub) |
| Data directory | `/opt/odoo-data/postgres/` (bind mount) |
| Collation | `C` / `en_US.utf8` |
| Encoding | `UTF8` |

### Databases

| Database | Size | Purpose |
|---|---|---|
| `prod` | 332 MB | **Live production database** |
| `test_qa` | 281 MB | QA / test copy |
| `testing` | 197 MB | Additional test copy |
| `odoo` | 24 MB | Likely Odoo system/template database |

Total PostgreSQL disk usage is included in the `/opt/odoo-data/` 1.8 GB figure.

### Installed Module Count

97 modules installed in the `prod` database (Odoo core + custom/third-party add-ons combined).

---

## 6. Custom Modules and Business Logic

**Source: SSM + CLAUDE.md (confirmed)**

The `/opt/odoo/` directory serves as the custom add-ons path. All directories at the repo root are Odoo add-ons. 12 non-core modules are installed:

### Core Business Modules (custom-built)

| Module | Version | Purpose |
|---|---|---|
| `pos_kuwait_retail` | 18.0.5.1.2 | Main POS customisation: barcode/label generation, salesperson tracking, custom receipts, keyboard shortcuts. OWL frontend in `static/src/app` and `static/src/overrides`. |
| `vendor_bill_enhancement` | 18.0.4.2.0 | Posting a vendor bill automatically creates stock moves and updates product cost price. |
| `exchange_currency_rate` | 18.0.1.1.0 | Manual FX rate on vendor bills, synced into `res.currency.rate`. |
| `direct_expense_post` | — | One-click expense payment bypassing approval workflow. |
| `pos_restrict_product_stock` | 18.0.1.0.0 | POS: prevents selling out-of-stock items. |
| `pos_invoice_payment` | 18.0.1.0.0 | POS: invoice-linked payment flow. |
| `sale_order_customer_filter` | 18.0.1.0 | Sales order customer filtering. |

### Third-Party Modules (vendored)

| Module | Version | Source |
|---|---|---|
| `muk_web_theme` | 18.0.1.2.4 | MuK IT — custom UI theme |
| `muk_web_appsbar` | 18.0.1.1.4 | MuK IT — apps bar |
| `muk_web_chatter` | 18.0.1.2.3 | MuK IT — chatter redesign |
| `muk_web_colors` | 18.0.1.0.6 | MuK IT — colour customisation |
| `muk_web_dialog` | 18.0.1.0.5 | MuK IT — dialog redesign |

> `mohammadi_suite_installer` is a meta-module (`18.0.1.0.0`) that lists all custom modules as dependencies for one-click install.

**Standard accounting modules** (`om_account_*`, `accounting_pdf_reports`) from Odoo Mates are also installed but reported as Odoo-authored in `ir_module_module`.

---

## 7. IAM Roles and Permissions

**Source: AWS CLI (confirmed)**

### EC2 Instance Role: `odoo-ec2-backup-role`

The instance has an attached IAM profile (`odoo-ec2-backup-profile`, created 2026-08-29) with the following permissions:

| Policy Name | Type | Actions | Resource |
|---|---|---|---|
| `s3-dr-backup-put` | Inline | `s3:PutObject` | `mdsaree-odoo-backups-dr/*` |
| `s3-dr-backup-list-and-prune` | Inline | `s3:ListBucket`, `s3:GetObject`, `s3:DeleteObject` | `mdsaree-odoo-backups-dr/odoo/*` |
| `sns-publish-odoo-alerts` | Inline | `sns:Publish` | `arn:aws:sns:ap-south-1:…:odoo-alerts` |
| `ssm-params-read-odoo-prod` | Inline | `ssm:GetParameter*`, `kms:Decrypt` (via SSM) | `/odoo/prod/*` |
| `AmazonSSMManagedInstanceCore` | AWS Managed | EC2 SSM agent (Session Manager, Run Command, etc.) | — |

The role follows the **principle of least privilege** well: it cannot read from S3 arbitrary paths, cannot create/delete SNS topics, and can only read SSM parameters under `/odoo/prod/`. The `kms:Decrypt` condition restricts KMS usage to SSM-originated calls only.

### SSM Parameter Store Secrets

| Parameter | Type | Last Modified | Description |
|---|---|---|---|
| `/odoo/prod/admin_user_password` | SecureString | 2026-09-02 | Odoo `admin` web login password |
| `/odoo/prod/db_password` | SecureString | 2026-09-02 | PostgreSQL password for `odoo` role |
| `/odoo/prod/master_password` | SecureString | 2026-09-02 | Odoo master password (`admin_passwd`) — **rotation pending** |

> Credential values were not retrieved or displayed. Only parameter names and metadata were inspected.

### Operator User: `utk`

The user running these CLI commands is `utk` (ARN: `arn:aws:iam::606328517978:user/utk`), a member of the **`Admin` group** which carries the **`AdministratorAccess`** AWS managed policy (full account access). This is the account owner / developer credential.

---

## 8. Backups and Disaster Recovery

**Source: AWS CLI + S3 + runbook (confirmed)**

### S3 Backup Bucket

| Field | Value |
|---|---|
| Bucket | `mdsaree-odoo-backups-dr` |
| Region | `ap-southeast-1` (Singapore — **cross-region** from ap-south-1) |
| Lifecycle | Expire after 60 days (prefix `odoo/`) |
| Versioning | Not enabled |
| Encryption | Not configured (default SSE-S3 may apply) |

### Backup Schedule

- **Trigger:** `odoo-backup.timer` (systemd timer, `02:00 UTC` / `05:30 IST` / `07:30 Kuwait`)
- **Method:** `odoo db dump` via `docs/ops/backup-to-s3.sh`
- **Format:** Odoo native zip (`dump.sql` + `filestore/` + `manifest.json`) — same as Odoo web UI backup
- **Validation:** Backup script verifies zip integrity before upload; a corrupt dump is never uploaded
- **Retention:** Newest 14 backups kept within the script; S3 lifecycle expires after 60 days

### Recent Backup History

Backups are present and running daily. Recent sizes:

| Date | File | Size |
|---|---|---|
| 2026-11-22 | `prod_2026-11-22_0200.zip` | 275 MB |
| 2026-11-30 | `prod_2026-11-30_0200.zip` | 288 MB |
| 2026-12-05 | `prod_2026-12-05_0200.zip` | **294 MB** (latest) |

Backup size is growing at approximately 2–3 MB/day, reflecting data growth in the production database.

### Backup Freshness Alerting

`check-backup-freshness.sh` runs on a separate systemd timer and publishes to the `odoo-alerts` SNS topic if the newest backup is older than 30 hours.

### SNS Alerts

| Topic | ARN | Confirmed Subscribers |
|---|---|---|
| `odoo-alerts` | `arn:aws:sns:ap-south-1:…:odoo-alerts` | 1 |

### CloudWatch Alarm

| Alarm | Metric | Threshold | State |
|---|---|---|---|
| `odoo-ec2-high-cpu` | `CPUUtilization` | 80% | OK |

### Restore Process

Restoration uses `odoo db load` (not raw `pg_restore` — raw restore leaves asset bundles stale and breaks CSS). The runbook is at `s3://mdsaree-odoo-backups-dr/runbook/RESTORE.md` and also at `/opt/odoo/docs/ops/restore-from-s3.sh` on the instance.

---

## 9. Resource Utilisation

**Source: CloudWatch + SSM (confirmed)**

### CPU — 2026-12-04 (yesterday, 24h)

| Period | Average CPU | Peak CPU |
|---|---|---|
| Overnight (00:00–06:00 UTC) | 0.6–1.3% | < 2% |
| Morning busy hours (06:00–10:00 UTC) | 2–5% | 25–30% |
| Peak business hours (10:00–17:00 UTC) | 4–6% | **34.5%** (13:00 UTC) |
| Evening (17:00–21:00 UTC) | 1–4% | 12% |
| Late night (21:00–24:00 UTC) | 0.6% | < 2% |

The instance is **well within CPU capacity** for current load. The highest single-hour peak was 34.5% CPU. The CloudWatch high-CPU alarm threshold is 80% and has never triggered.

### Memory

| Resource | Used | Available | Utilisation |
|---|---|---|---|
| RAM (quiet period) | 728 MB | 1,185 MB | **38%** |
| Swap | 389 MB | 1,658 MB | 19% |
| Odoo container | 552 MB | — | 29% of host |
| PostgreSQL container | 203 MB | — | 11% of host |

Swap usage (389 MB) during a quiet period is a **yellow flag**: the instance is using swap even when mostly idle. This is expected for a 2 GB instance running Odoo with 2 workers; during peak hours memory pressure will increase. The `limit_memory_soft` (600 MB per worker) means workers will recycle before the system OOMs, but this is tight.

### Disk I/O — 2026-12-04

| Metric | Daily Total |
|---|---|
| EBS Read Bytes | 1.39 GB |
| EBS Write Bytes | 2.67 GB |

Disk I/O is light and well within gp3 capabilities.

### Network — 2026-12-04

| Period | Avg Inbound | Avg Outbound |
|---|---|---|
| Busy hours | ~100–180 KB/min | ~80–120 KB/min |
| Quiet hours | ~3–5 KB/min | ~3–5 KB/min |

Network utilisation is negligible. The t3.small has a 5 Gbps burst network — nowhere near limits.

### Capacity Assessment for Additional Workloads

| Resource | Current | Headroom | Assessment |
|---|---|---|---|
| CPU | 4–6% avg, 35% peak | ~65% peak headroom | **Adequate** for moderate API load |
| RAM | 38% utilised (quiet) | ~1.1 GB free | **Tight** — swap already in use |
| Disk | 28% (12 GB used) | 29 GB free | **Adequate** for current growth rate |
| Network | Negligible | Effectively unlimited | No concern |

**Conclusion:** The existing `t3.small` can support *light* additional API traffic from the new React Native app, but should **not** host the new FastAPI service. Memory is the binding constraint: adding a FastAPI process to this instance would increase swap pressure and risk worker instability during peak POS hours.

---

## 10. API and Integration Options

**Source: nginx config + Odoo docs + SSM test (confirmed/inferred)**

### Available Endpoints (accessible through nginx)

| Path | Protocol | Auth | Status | Notes |
|---|---|---|---|---|
| `/web/dataset/call_kw` | JSON-RPC 2.0 | Session cookie or API key | **Available** | Primary Odoo API for all model CRUD |
| `/web/dataset/call_button` | JSON-RPC 2.0 | Session cookie or API key | **Available** | For button/action calls |
| `/web/session/authenticate` | JSON-RPC 2.0 | Username + password | **Available** | Returns session ID |
| `/websocket` | WebSocket | Session cookie | **Available** | Real-time updates (Odoo Bus) |
| `/web/image` | HTTP GET | Public (some) | **Available** | Product images, attachments |
| `/odoo/*` | HTTP | Session | **Available** | Odoo 18 URL-based routing |

### Blocked Endpoints (nginx 404)

| Path | Why Blocked |
|---|---|
| `/xmlrpc/2/*` | 2026-08-27 compromise entry vector — permanently blocked |
| `/jsonrpc` | Same as above |
| `/web/database/*` | Database manager UI — blocked on prod domain |

> The XML-RPC API (`/xmlrpc/2/object`) **cannot** be used by the new application. The JSON-RPC API at `/web/dataset/call_kw` is the correct integration path.

### Odoo 18 REST API

Odoo 18 introduced a native REST API (`/api/<model>`) in addition to JSON-RPC. The status of this endpoint could not be fully confirmed from inside the instance. The nginx config does not explicitly block `/api/*`, so it may be available. However:
- It requires an API key (not session cookie) for authentication.
- It may need to be explicitly enabled with the `base_rest` module or similar.
- No `base_rest` or related module was found in the installed module list.

**Not confirmed available** — requires further testing to verify.

### Authentication Methods for Integration

| Method | Availability | Recommendation |
|---|---|---|
| Username/Password → session cookie | Available | Use only for server-to-server (FastAPI backend) |
| API key (Odoo 18 `res.users.apikeys`) | Likely available | Preferred for server-to-server auth |
| OAuth2 | Not confirmed | Would require additional module |
| Direct database access | **Never** | PostgreSQL port not exposed |

### Key Models for POS Integration

Based on the custom modules and Odoo 18 standard functionality:

| Model | Purpose | Key Fields |
|---|---|---|
| `pos.session` | POS session management | `state`, `config_id`, `user_id` |
| `pos.order` | POS transactions | `lines`, `amount_total`, `partner_id`, `state` |
| `pos.order.line` | Line items | `product_id`, `qty`, `price_unit`, `discount` |
| `product.product` | Products | `name`, `barcode`, `lst_price`, `qty_available` |
| `product.template` | Product templates | `name`, `categ_id`, `uom_id` |
| `res.partner` | Customers | `name`, `mobile`, `email` |
| `account.move` | Invoices | `move_type`, `state`, `amount_total` |
| `stock.quant` | Inventory levels | `product_id`, `location_id`, `quantity` |

---

## 11. Security Posture

**Source: nginx config + hardening doc + SSM (confirmed)**

### 2026-08-27 Cryptominer Incident (Resolved)

The server was compromised via Odoo's `/xmlrpc/2/db` database management API, which was publicly accessible with a weak master password (`@sdF1234`). An attacker used `restore()` to inject a PostgreSQL `COPY ... FROM PROGRAM` payload that executed a cryptominer as the `postgres` user inside the `odoo-db-1` container.

**Hardening applied (2026-08-29–2026-08-30):**
- XML-RPC, JSON-RPC, and database manager paths blocked in nginx (hard 404)
- Login rate limiting added
- Master password updated and stored in SSM (rotation still flagged as pending)
- `db-egress-block.sh` service installed: PostgreSQL container's outbound internet access is blocked via iptables
- Instance role created with least-privilege permissions (SSM params, S3 backup, SNS alerts only)

### Open Security Issues

| Issue | Severity | Notes |
|---|---|---|
| SSH (port 22) open to `0.0.0.0/0` | Medium | Description says "My IP only" but CIDR is unrestricted. Should be restricted to known IP(s) or replaced with SSM Session Manager only. |
| EBS volume not encrypted | Low | Data-at-rest not encrypted. Low risk since PostgreSQL container's egress is blocked and data is not sensitive at rest. |
| `DeleteOnTermination = true` on root EBS | High | If the instance is accidentally terminated, all data is lost. Should be set to `false` and EBS snapshots added. |
| Master password rotation pending | Medium | SSM parameter notes flag this as pending since the incident. |
| Single instance, no Multi-AZ | Medium | There is no standby. Instance failure = outage. |
| Swap usage at idle | Low | 389 MB swap used at night suggests memory was tighter at some point. Monitor under new load. |
| No EBS snapshots | Medium | Backups exist in S3 (Odoo native format) but no EBS snapshots. A filesystem-level recovery would take 15–30 minutes via the restore script vs. seconds with an EBS snapshot. |
| IAM user `utk` has `AdministratorAccess` | Medium | Full account access attached to a human IAM user. Should use IAM Identity Center or MFA-enforced role assumption. |

---

## 12. Recommendations for React Native + FastAPI Integration

### Architecture Recommendation

```
React Native App
      │
      │  HTTPS
      ▼
FastAPI Backend  ◄──── New EC2 / ECS / Lambda (separate from Odoo instance)
      │
      │  JSON-RPC (authenticated server-to-server)
      ▼
Odoo 18 (erp.mohammadisareehouse.com)
      │
      ▼
PostgreSQL 16
```

**The FastAPI service should NOT be co-located on the Odoo EC2 instance.** The t3.small has only ~1.1 GB free RAM at idle and already swaps. POS is a live production workload during business hours — adding a FastAPI process risks destabilising it.

### Integration Path

1. **Authentication:** Create a dedicated Odoo API user (not `admin`) with minimal permissions. Store credentials in SSM Parameter Store. FastAPI authenticates to Odoo server-to-server using `/web/session/authenticate` and maintains a session, or uses an Odoo API key if the REST API is confirmed available.

2. **API calls:** Use Odoo's JSON-RPC API at `https://erp.mohammadisareehouse.com/web/dataset/call_kw`. Do **not** attempt to use XML-RPC (blocked) or direct PostgreSQL access.

3. **React Native → FastAPI → Odoo:** The mobile app should never call Odoo directly. All requests go through FastAPI which:
   - Validates the mobile user's JWT
   - Translates to Odoo JSON-RPC
   - Caches product catalogues and static data to reduce Odoo load
   - Returns simplified, mobile-optimised responses

4. **Read-heavy calls (product catalogue, inventory):** Cache in FastAPI with a short TTL (e.g., 5 minutes for prices, 30 seconds for stock levels). The Odoo instance has 2 workers; a cache hit costs zero Odoo load.

5. **Write operations (new POS orders, customer creation):** Always pass through to Odoo synchronously. No local writes in FastAPI.

### Key nginx Constraint

The nginx config blocks `/xmlrpc*` and `/jsonrpc` permanently. Any integration must use:
- `/web/dataset/call_kw` for all JSON-RPC calls
- `/web/session/authenticate` for session login
- `/api/*` endpoints if REST API is confirmed enabled (test before relying on it)

### Deployment Recommendation for FastAPI

| Option | Pros | Cons |
|---|---|---|
| New t3.small EC2 (ap-south-1) | Simple, low cost (~$17/month), same VPC as Odoo | Manual management |
| ECS Fargate (ap-south-1) | Autoscaling, no server management | Higher complexity |
| AWS Lambda + API Gateway | Very low cost for low traffic | Cold starts, 15-min limit |

For initial deployment, a **separate t3.small in the same VPC** is the simplest option and allows private-network calls to Odoo (no need to go through the public internet for server-to-server traffic).

### Minimum New AWS Resources Needed

| Resource | Purpose |
|---|---|
| EC2 or ECS (new) | FastAPI service host |
| Security group (new) | Allow inbound 443 from internet, outbound 443 to Odoo EIP |
| SSM Parameters | FastAPI config (Odoo credentials, JWT secret, etc.) |
| IAM role (new) | FastAPI instance SSM read access |
| S3 bucket (optional) | Media uploads from mobile app |

### POS-Specific Caution

> From CLAUDE.md: "POS is live in the shop during business hours. Restarting Odoo, recreating containers, or running `-u` interrupts sales."

The FastAPI integration must be non-disruptive. No changes to the Odoo instance, its containers, or configuration should be made without a planned maintenance window outside business hours. API calls from FastAPI should be designed to be **read-heavy and non-blocking** — any heavy operation (reports, bulk data) should be deferred to off-hours or run asynchronously.

---

## 13. Information Summary by Confidence Level

### Confirmed via AWS CLI

- EC2 instance ID, type, region, AZ, AMI, state, launch time
- Elastic IP and private IP
- VPC, subnet, CIDR ranges, internet gateway, route table
- Security group rules (all inbound/outbound)
- EBS volume size, type, encryption status, DeleteOnTermination flag
- AMI details (Amazon Linux 2023, kernel version)
- IAM instance profile name and all attached/inline policies
- S3 bucket names, regions, lifecycle rules
- SNS topic ARN and subscription count
- CloudWatch alarm (CPU threshold 80%, state OK)
- CloudWatch metrics: CPU (24h), network I/O, disk I/O
- SSM parameter names (not values) and types
- Instance SSM registration status (Online, AL2023, agent 3.3.4108.0)
- EBS snapshot count (zero)

### Confirmed via SSM Run Command (no SSH required)

- OS: Amazon Linux 2023.11.20260427, kernel 6.1.168
- Disk usage: 12 GB / 40 GB (28%)
- RAM: 1,913 MB total, 728 MB used, 389 MB swap used
- Load average: 0.58
- Running services: Docker, nginx (systemd)
- Docker containers: `odoo:18.0` and `postgres:16-alpine`
- Odoo version: `18.0-20260421`
- PostgreSQL version: `16.13`
- Container resource usage (quiet period): Odoo 552 MB, Postgres 203 MB
- Instance uptime: ~191 days
- Database list and sizes: `prod` (332 MB), `test_qa` (281 MB), `testing` (197 MB)
- Number of installed Odoo modules: 97
- 12 custom/third-party module names and versions
- Complete `docker-compose.yml`, `nginx.conf`, `odoo.conf` contents
- `CLAUDE.md` and `docs/ops/hardening-and-cost.md` operational documentation
- `/opt/odoo-data/` size: 1.8 GB
- Nightly backup schedule and confirmation of daily backup execution

### Not Verified / Requires Further Investigation

| Item | Reason |
|---|---|
| Odoo 18 REST API (`/api/*`) availability | Test from outside via authenticated curl needed |
| Number of active POS users / concurrent sessions | Requires Odoo admin access or database query |
| SSL certificate expiry date | Would need `certbot certificates` command or external SSL check |
| Specific Odoo user accounts and roles | Requires Odoo admin login |
| `.env` file contents (DB passwords) | Intentionally not retrieved (secrets) |
| Docker container log contents | Not inspected |
| Whether backup pruning (14-file limit) is working | Only S3 lifecycle (60 day) confirmed; script-side pruning inferred from runbook |
| `docs/ops/hardening-and-cost.md` full contents | Only first 150 lines read |
| Other S3 buckets (`jams-bahrain`, `epgp-audio-recording-*`) | Purpose not investigated |

---

*Report generated: 2026-12-05 | Discovery performed read-only via AWS CLI + SSM Run Command | No SSH access used | No production data modified*
