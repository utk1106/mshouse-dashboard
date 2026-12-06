# Deployment Architecture — Mohammadi Saree House React Native + FastAPI

**Version:** 1.0  
**Date:** 2026-12-05  
**Status:** Plan — no resources provisioned  
**Based on:** `docs/aws-odoo-discovery.md` (read-only audit of existing Odoo infrastructure)

---

## Table of Contents

1. [Architecture Overview](#1-architecture-overview)
2. [EC2 Instance Sizing and Storage](#2-ec2-instance-sizing-and-storage)
3. [Docker Compose Architecture](#3-docker-compose-architecture)
4. [Networking and Security Groups](#4-networking-and-security-groups)
5. [Odoo Private API Connectivity](#5-odoo-private-api-connectivity)
6. [Database and Backup Strategy](#6-database-and-backup-strategy)
7. [Terraform Infrastructure Structure](#7-terraform-infrastructure-structure)
8. [GitHub Actions CI/CD Strategy](#8-github-actions-cicd-strategy)
9. [Monthly AWS Cost Estimate](#9-monthly-aws-cost-estimate)
10. [Future Scaling Approach](#10-future-scaling-approach)
11. [Constraints and Non-Goals](#11-constraints-and-non-goals)

---

## 1. Architecture Overview

### Topology

```
┌─────────────────────────────────────────────────────────────────┐
│  Mobile Clients                                                  │
│  React Native + Expo (Android / iOS)                            │
└──────────────────────────┬──────────────────────────────────────┘
                           │ HTTPS (api.mohammadisareehouse.com)
                           │
┌──────────────────────────▼──────────────────────────────────────┐
│  AWS ap-south-1  —  VPC 172.31.0.0/16  (default)                │
│                                                                  │
│  ┌──────────────────────────────────────┐                        │
│  │  NEW EC2: t3.medium  (ap-south-1b)   │                        │
│  │  api.mohammadisareehouse.com         │                        │
│  │  Private IP: 172.31.x.x (new)        │                        │
│  │                                      │                        │
│  │  nginx (host)                        │                        │
│  │    ↓ 127.0.0.1:8000                  │                        │
│  │  FastAPI  ──────► PostgreSQL 16      │                        │
│  │  (Docker)         (Docker)           │                        │
│  └───────────┬──────────────────────────┘                        │
│              │ HTTPS via private DNS                             │
│              │ (172.31.41.250 : 443)                             │
│  ┌───────────▼──────────────────────────┐                        │
│  │  EXISTING EC2: t3.small              │                        │
│  │  erp.mohammadisareehouse.com         │  ← No changes made     │
│  │  Private IP: 172.31.41.250           │                        │
│  │                                      │                        │
│  │  nginx → Odoo 18 (Docker)            │                        │
│  │            ↓                         │                        │
│  │         PostgreSQL 16 (Docker)       │                        │
│  └──────────────────────────────────────┘                        │
│                                                                  │
│  S3: mdsaree-api-backups-dr (ap-southeast-1)   ◄── pg_dump daily │
│  S3: mdsaree-api-uploads (ap-south-1)          ◄── documents     │
│  S3: mdsaree-odoo-backups-dr (existing)                          │
│  Route 53 Private Hosted Zone (new)                              │
│  SSM Parameter Store /api/prod/* (new)                           │
└─────────────────────────────────────────────────────────────────┘
```

### Design Principles

- **Separation of concerns:** The new EC2 hosts only the FastAPI service and its own PostgreSQL. The Odoo EC2 is never touched.
- **Private-network API calls:** FastAPI reaches Odoo over the VPC private network via a Route 53 private hosted zone, avoiding internet round-trips.
- **No secrets in code:** All credentials live in SSM Parameter Store. Docker reads them from an `.env` file rendered at deploy time from SSM.
- **Same operational patterns as Odoo:** Same backup format (systemd timers → S3), same SSM-based secret sync, same nginx + Certbot setup — to minimise operational cognitive load.
- **Minimal blast radius:** A failure of the FastAPI EC2 does not affect Odoo or the POS in any way.

---

## 2. EC2 Instance Sizing and Storage

### Why Not t3.small

The existing Odoo t3.small is already running 389 MB of swap at idle (discovered in the audit). A second t3.small running FastAPI + PostgreSQL + Docker would reproduce the same memory pressure. For a production retail POS system, that is a reliability risk.

### Recommended: t3.medium

| Attribute | Value | Rationale |
|---|---|---|
| Instance type | `t3.medium` | 2 vCPU / 4 GB RAM — 2× RAM of t3.small, same CPU |
| Region | `ap-south-1` (Mumbai) | Same region as Odoo; low latency for API calls |
| AZ | `ap-south-1b` | Different AZ from Odoo (ap-south-1a) for future resilience |
| OS | Amazon Linux 2023 | Same as Odoo instance; consistent ops patterns |
| Tenancy | Default | |
| IMDS | IMDSv2 only | Hardened from day 1 (Odoo was already on IMDSv2) |

**Projected memory utilisation at peak:**

| Process | Estimated Usage |
|---|---|
| PostgreSQL 16 (shared_buffers=256 MB) | ~450 MB |
| FastAPI (2 uvicorn workers + gunicorn) | ~350 MB |
| nginx (host) | ~30 MB |
| OS + Docker daemon | ~300 MB |
| **Total estimated** | **~1.13 GB / 4 GB (28%)** |

This leaves ~2.8 GB headroom, which comfortably absorbs traffic bursts and future worker growth without swapping.

### Storage

| Volume | Type | Size | Encrypted | DeleteOnTermination | Purpose |
|---|---|---|---|---|---|
| Root `/dev/xvda` | gp3 | **30 GB** | **Yes** | **No** | OS, Docker images, logs |

Encryption and `DeleteOnTermination = false` are set from the start — lessons from the existing Odoo volume (40 GB unencrypted, DeleteOnTermination = true).

Application data (`/opt/api-data/`) lives on the root volume. At current scale (product cache, audit logs, mobile sessions) this will not approach 30 GB within 12 months.

| Path | Contents | Estimated initial size |
|---|---|---|
| `/opt/api-data/postgres/` | PostgreSQL data directory | ~200 MB |
| `/opt/api-data/uploads/` | Staging area before S3 upload | ~1 GB (temp) |
| `/opt/api/` | Application repo (compose, config) | ~50 MB |

### Elastic IP

One Elastic IP allocated and associated with the new instance. Static IP ensures the domain `api.mohammadisareehouse.com` does not break on stop/start.

---

## 3. Docker Compose Architecture

### Service Layout

Nginx runs on the **host** (not in Docker Compose), mirroring the Odoo setup. This simplifies Let's Encrypt certificate management with Certbot and avoids bind-mount complexity.

```
Host (Amazon Linux 2023)
│
├── nginx (systemd)              ← port 80, 443 → 127.0.0.1:8000
│     certbot (Let's Encrypt)
│
└── Docker Compose (systemd)
      ├── api      (FastAPI)     ← 127.0.0.1:8000:8000
      └── db       (PostgreSQL)  ← internal only, no exposed port
```

### `docker-compose.yml`

```yaml
services:

  api:
    image: ${ECR_REGISTRY}/mdsaree-api:${IMAGE_TAG:-latest}
    restart: always
    depends_on:
      db:
        condition: service_healthy
    ports:
      - "127.0.0.1:8000:8000"
    env_file: .env
    environment:
      - DATABASE_URL=postgresql+asyncpg://msapi:${DB_PASSWORD}@db:5432/msapi_prod
      - ODOO_BASE_URL=https://erp.mohammadisareehouse.com
      - AWS_REGION=ap-south-1
    volumes:
      - /opt/api-data/uploads:/app/uploads
    logging:
      driver: json-file
      options:
        max-size: "50m"
        max-file: "5"

  db:
    image: postgres:16-alpine
    restart: always
    env_file: .env
    environment:
      - POSTGRES_DB=msapi_prod
      - POSTGRES_USER=msapi
      - POSTGRES_PASSWORD=${DB_PASSWORD}
    volumes:
      - /opt/api-data/postgres:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U msapi -d msapi_prod"]
      interval: 10s
      timeout: 5s
      retries: 5
    command: >
      postgres
        -c shared_buffers=256MB
        -c max_connections=50
        -c work_mem=4MB
        -c maintenance_work_mem=64MB
        -c effective_cache_size=1GB
        -c log_min_duration_statement=500
        -c log_connections=off
    logging:
      driver: json-file
      options:
        max-size: "20m"
        max-file: "3"
```

### `docker-compose.override.yml` (local development only — not on EC2)

```yaml
services:
  api:
    build:
      context: .
      dockerfile: Dockerfile
    image: mdsaree-api:dev
    volumes:
      - .:/app          # live reload
    command: uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
    environment:
      - DATABASE_URL=postgresql+asyncpg://msapi:dev_password@db:5432/msapi_dev

  db:
    ports:
      - "5433:5432"     # expose locally for psql / pgAdmin
    environment:
      - POSTGRES_DB=msapi_dev
      - POSTGRES_PASSWORD=dev_password
    command: postgres   # no tuning flags locally
```

### nginx Configuration (host-level, `/etc/nginx/conf.d/api.conf`)

```nginx
upstream fastapi {
    server 127.0.0.1:8000;
}

limit_req_zone $binary_remote_addr zone=api_auth:10m rate=30r/m;

server {
    server_name api.mohammadisareehouse.com;

    proxy_read_timeout    60s;
    proxy_connect_timeout 10s;
    proxy_send_timeout    60s;
    client_max_body_size  20m;

    access_log /var/log/nginx/api.access.log;
    error_log  /var/log/nginx/api.error.log;

    # Stricter rate limit on auth endpoints
    location ~ ^/auth/(login|token|refresh) {
        limit_req zone=api_auth burst=10 nodelay;
        proxy_pass         http://fastapi;
        proxy_set_header   X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto $scheme;
        proxy_set_header   X-Real-IP         $remote_addr;
        proxy_set_header   Host              $http_host;
    }

    location / {
        proxy_pass         http://fastapi;
        proxy_set_header   X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto $scheme;
        proxy_set_header   X-Real-IP         $remote_addr;
        proxy_set_header   Host              $http_host;
        proxy_buffering    off;
    }

    gzip on;
    gzip_types application/json text/plain;

    listen 443 ssl;
    ssl_certificate     /etc/letsencrypt/live/api.mohammadisareehouse.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.mohammadisareehouse.com/privkey.pem;
    include             /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam         /etc/letsencrypt/ssl-dhparams.pem;
}

server {
    listen 80;
    server_name api.mohammadisareehouse.com;
    return 301 https://$host$request_uri;
}
```

### FastAPI Application Structure

```
app/
├── main.py               # FastAPI app, lifespan, middleware
├── config.py             # Settings from env vars (pydantic-settings)
├── database.py           # Async SQLAlchemy engine + session
├── auth/
│   ├── router.py         # POST /auth/login, /auth/refresh, /auth/logout
│   ├── jwt.py            # JWT creation/validation
│   └── models.py         # MobileUser, RefreshToken (DB models)
├── odoo/
│   ├── client.py         # Async JSON-RPC client for Odoo
│   ├── auth.py           # Odoo session / API key management
│   └── models.py         # Pydantic models for Odoo responses
├── products/
│   ├── router.py         # GET /products, /products/{id}
│   ├── service.py        # Cache-first read from Odoo
│   └── models.py
├── pos/
│   ├── router.py         # POST /pos/orders, GET /pos/sessions
│   ├── service.py        # Write-through to Odoo
│   └── models.py
├── customers/
│   ├── router.py         # GET /customers, POST /customers
│   └── service.py
├── inventory/
│   ├── router.py         # GET /inventory/stock
│   └── service.py
└── uploads/
    ├── router.py         # POST /uploads/document
    └── service.py        # S3 presigned URL or direct upload
```

---

## 4. Networking and Security Groups

### New Security Group: `sg-mdsaree-api-server`

| Direction | Protocol | Port | Source / Destination | Description |
|---|---|---|---|---|
| Inbound | TCP | 443 | `0.0.0.0/0` | Mobile clients (HTTPS) |
| Inbound | TCP | 80 | `0.0.0.0/0` | Let's Encrypt challenge + HTTP→HTTPS redirect |
| Inbound | TCP | 22 | **(none — omit entirely)** | Use SSM Session Manager only |
| Outbound | TCP | 443 | `0.0.0.0/0` | Odoo API calls, S3, AWS APIs, Let's Encrypt OCSP |
| Outbound | TCP | 443 | `sg-0a77ee12d529cc564` (Odoo SG) | Explicit rule for Odoo (belt + braces) |

**No port 22 inbound.** All shell access uses SSM Session Manager (the IAM instance role carries `AmazonSSMManagedInstanceCore`). This eliminates the attack surface that the existing Odoo instance has (`22/TCP 0.0.0.0/0`).

### Odoo Security Group — No Changes

The existing Odoo SG (`sg-0a77ee12d529cc564`) already allows `443/TCP 0.0.0.0/0`. No modification is required for FastAPI→Odoo connectivity — the new EC2 will reach Odoo on port 443 like any other HTTPS client.

A future hardening improvement (documented but not blocking): restrict Odoo port 443 to known sources (new EC2 SG + a known operator IP range). This requires modifying the Odoo SG and is therefore deferred beyond initial launch.

### Route 53 Private Hosted Zone

A Route 53 **private hosted zone** for `mohammadisareehouse.com` is associated with the default VPC (`vpc-0de24f333b5d9a18e`). It contains a single record:

| Record | Type | Value |
|---|---|---|
| `erp.mohammadisareehouse.com` | A | `172.31.41.250` (Odoo private IP) |

**Effect:** When `api.mohammadisareehouse.com` (the new EC2) resolves `erp.mohammadisareehouse.com`, DNS returns the **private IP** `172.31.41.250` instead of the public Elastic IP. The TLS certificate (issued for the domain name) remains valid. API traffic between FastAPI and Odoo stays entirely within the VPC — no internet hop, lower latency, no egress data transfer cost.

External clients (browsers, Odoo mobile app) continue to resolve `erp.mohammadisareehouse.com` to the public Elastic IP as before — the private hosted zone only affects resolution **inside the VPC**.

**Cost:** $0.50/month.

### DNS Record for New API Server

A DNS A record `api.mohammadisareehouse.com → <new Elastic IP>` must be added at the existing DNS registrar (not managed by Terraform, as the registrar is unknown). This is a manual one-time step documented in the runbook.

---

## 5. Odoo Private API Connectivity

### Why JSON-RPC, Not XML-RPC

The existing nginx on the Odoo server permanently blocks:
- `/xmlrpc/*` — 404
- `/jsonrpc` — 404
- `/web/database/*` — 404

The only permitted API path is **`/web/dataset/call_kw`** (POST, JSON-RPC 2.0). All FastAPI→Odoo calls must use this endpoint.

### Authentication Strategy

Use an **Odoo API key** (Odoo 18 `res.users.apikeys` feature) rather than username/password sessions. API keys:
- Never expire (unlike session cookies)
- Are scoped to a specific Odoo user
- Can be revoked from the Odoo backend without code changes
- Avoid the 30-minute session idle timeout

**Setup steps (one-time, manual):**
1. Create a dedicated Odoo user `api-bridge` with minimal permissions (POS read/write, product read, customer read/write, inventory read).
2. Generate an API key for that user via `Settings → Technical → API Keys`.
3. Store the key in SSM Parameter Store at `/api/prod/odoo_api_key` (SecureString).
4. The `deploy.sh` script on the new instance renders `.env` from SSM, same as the Odoo deploy pattern.

**Never store Odoo credentials in:**
- Docker images
- GitHub repository (even encrypted)
- Instance user-data scripts
- Hardcoded in application code

### Odoo JSON-RPC Client (FastAPI)

```python
# app/odoo/client.py

import httpx
from app.config import settings

class OdooClient:
    """
    Async JSON-RPC 2.0 client for Odoo /web/dataset/call_kw.
    Uses an API key — session management not required.
    """
    def __init__(self):
        # Private DNS resolves to 172.31.41.250 within VPC
        self._base = settings.odoo_base_url
        self._api_key = settings.odoo_api_key
        self._db = "prod"

    async def call(
        self,
        model: str,
        method: str,
        args: list,
        kwargs: dict | None = None,
    ):
        async with httpx.AsyncClient(timeout=30) as client:
            payload = {
                "jsonrpc": "2.0",
                "method": "call",
                "id": 1,
                "params": {
                    "model": model,
                    "method": method,
                    "args": args,
                    "kwargs": kwargs or {},
                },
            }
            resp = await client.post(
                f"{self._base}/web/dataset/call_kw",
                json=payload,
                headers={
                    "Content-Type": "application/json",
                    "X-Odoo-Database": self._db,
                    "Authorization": f"Bearer {self._api_key}",
                },
            )
            resp.raise_for_status()
            data = resp.json()
            if "error" in data:
                raise OdooAPIError(data["error"])
            return data["result"]
```

### Product Catalogue Caching

Odoo has 2 workers. Reading the full product catalogue on every mobile app open would add unnecessary load during POS hours. The FastAPI service caches product data in its own PostgreSQL:

| Cache target | TTL | Invalidation |
|---|---|---|
| Product list (name, barcode, price) | 5 minutes | Background async refresh |
| Product images (served via S3 or Odoo `/web/image`) | No cache needed — served by Odoo directly via URL |
| Inventory stock levels | 60 seconds | Real-time on order creation |
| Customer list | 10 minutes | On customer create/update |

Write operations (new POS orders, new customers) always pass through synchronously to Odoo — no local queue or eventual consistency for writes.

### Key Odoo Models Used

| Model | Operations | Use in app |
|---|---|---|
| `pos.session` | `search_read` | Active session check |
| `pos.order` | `create`, `search_read` | Submit orders, order history |
| `pos.order.line` | (created with order) | Line items |
| `product.product` | `search_read` | Product catalogue |
| `product.template` | `search_read` | Product details |
| `res.partner` | `search_read`, `create` | Customer lookup and creation |
| `stock.quant` | `search_read` | Stock levels |
| `pos.config` | `search_read` | POS config (payment methods, etc.) |

---

## 6. Database and Backup Strategy

### New PostgreSQL — Purpose and Scope

The PostgreSQL instance on the new EC2 stores **FastAPI-specific data only**. It is not a replica or replacement of Odoo's PostgreSQL.

**Tables in `msapi_prod`:**

| Table | Purpose |
|---|---|
| `mobile_users` | App staff accounts (linked to Odoo user ID) |
| `refresh_tokens` | JWT refresh token store (rotated on use) |
| `audit_log` | Mobile action audit trail (order submissions, logins) |
| `product_cache` | Snapshot of Odoo products (refreshed every 5 min) |
| `customer_cache` | Snapshot of Odoo customers (refreshed every 10 min) |
| `s3_uploads` | Metadata for documents uploaded to S3 |

Schema migrations are managed by **Alembic** and run automatically on deploy before the new container starts.

### S3 Buckets (New)

#### `mdsaree-api-backups-dr` (ap-southeast-1 — cross-region)

| Setting | Value |
|---|---|
| Region | `ap-southeast-1` (Singapore) — different region from EC2 |
| Encryption | SSE-S3 (AES-256) |
| Public access | Blocked (all four block public access settings) |
| Versioning | Enabled |
| Lifecycle | Expire backups after 60 days |
| Purpose | Nightly `pg_dump` of `msapi_prod` |

#### `mdsaree-api-uploads` (ap-south-1)

| Setting | Value |
|---|---|
| Region | `ap-south-1` — same region as EC2 |
| Encryption | SSE-S3 |
| Public access | Blocked |
| Versioning | Enabled |
| CORS | Allow GET from `api.mohammadisareehouse.com` |
| Lifecycle | Move to S3-IA after 90 days; Glacier after 1 year |
| Purpose | Documents, images uploaded via mobile app |

### Backup Schedule

Mirrors the Odoo backup pattern exactly:

```
# /etc/systemd/system/api-backup.timer
[Unit]
Description=Nightly FastAPI DB backup to S3

[Timer]
OnCalendar=*-*-* 03:00:00 UTC   # 1 hour after Odoo backup (02:00 UTC)
Persistent=true

[Install]
WantedBy=timers.target
```

```bash
# /opt/api-data/backup-to-s3.sh
#!/bin/bash
set -euo pipefail

BUCKET="mdsaree-api-backups-dr"
DATE=$(date -u +"%Y-%m-%d_%H%M")
TMPFILE="/tmp/api-db-${DATE}.sql.gz"

# Dump compressed
docker exec odoo-db-1 ... # NO — wrong container
docker compose -f /opt/api/docker-compose.yml exec -T db \
  pg_dump -U msapi msapi_prod | gzip > "${TMPFILE}"

# Validate
[ -s "${TMPFILE}" ] || { echo "Dump is empty"; exit 1; }

# Upload
aws s3 cp "${TMPFILE}" "s3://${BUCKET}/api/${DATE}.sql.gz"

# Prune: keep newest 14
aws s3 ls "s3://${BUCKET}/api/" \
  | sort -k1,2 \
  | head -n -14 \
  | awk '{print $4}' \
  | xargs -r -I{} aws s3 rm "s3://${BUCKET}/api/{}"

rm -f "${TMPFILE}"

# Alert SNS on failure (trap handles this)
```

### IAM Role for New EC2: `api-ec2-role`

Inline policies (principle of least privilege):

| Policy | Actions | Resource |
|---|---|---|
| `s3-api-backup-put` | `s3:PutObject` | `mdsaree-api-backups-dr/*` |
| `s3-api-backup-prune` | `s3:ListBucket`, `s3:GetObject`, `s3:DeleteObject` | `mdsaree-api-backups-dr/api/*` |
| `s3-api-uploads-rw` | `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject` | `mdsaree-api-uploads/*` |
| `sns-publish-api-alerts` | `sns:Publish` | `arn:aws:sns:ap-south-1:…:odoo-alerts` (reuse existing) |
| `ssm-params-read-api-prod` | `ssm:GetParameter*`, `kms:Decrypt` (via SSM) | `/api/prod/*` |
| `ecr-read` | `ecr:GetDownloadUrlForLayer`, `ecr:BatchGetImage`, `ecr:GetAuthorizationToken` | ECR repository |

Attached managed policy: `AmazonSSMManagedInstanceCore` (SSM Session Manager, no SSH needed).

---

## 7. Terraform Infrastructure Structure

### Repository Layout

```
terraform/
├── README.md
├── backend.tf                   # S3 state + DynamoDB lock
├── main.tf                      # Provider config, module calls
├── variables.tf                 # Input variable declarations
├── outputs.tf                   # Useful outputs (EC2 IP, SG IDs, etc.)
├── terraform.tfvars.example     # Template — never commit real values
│
└── modules/
    ├── api_ec2/                 # EC2 + EIP + IAM profile + SG
    │   ├── main.tf
    │   ├── variables.tf
    │   └── outputs.tf
    └── api_storage/             # S3 buckets + lifecycle + encryption
        ├── main.tf
        ├── variables.tf
        └── outputs.tf
```

### `backend.tf`

```hcl
terraform {
  backend "s3" {
    bucket         = "mdsaree-terraform-state"
    key            = "api-server/terraform.tfstate"
    region         = "ap-south-1"
    encrypt        = true
    dynamodb_table = "mdsaree-terraform-locks"
  }
}
```

> **Before first `terraform init`:** Create the state bucket and DynamoDB table manually (or via a separate bootstrap script). These cannot be managed by the same Terraform state they store.

### `main.tf`

```hcl
terraform {
  required_version = ">= 1.9"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = var.aws_region
}

module "api_ec2" {
  source = "./modules/api_ec2"

  instance_type        = var.instance_type
  ami_id               = var.ami_id               # Amazon Linux 2023
  key_name             = var.key_name              # Optional; prefer SSM-only
  vpc_id               = var.vpc_id               # vpc-0de24f333b5d9a18e
  subnet_id            = var.subnet_id            # ap-south-1b subnet
  environment          = var.environment
  project              = var.project
}

module "api_storage" {
  source = "./modules/api_storage"

  backup_bucket_name  = "mdsaree-api-backups-dr"
  backup_bucket_region = "ap-southeast-1"
  uploads_bucket_name = "mdsaree-api-uploads"
  environment         = var.environment
}

# Route 53 Private Hosted Zone
resource "aws_route53_zone" "private" {
  name    = "mohammadisareehouse.com"
  comment = "Private DNS — routes erp.* to Odoo private IP within VPC"

  vpc {
    vpc_id = var.vpc_id
  }
}

resource "aws_route53_record" "odoo_private" {
  zone_id = aws_route53_zone.private.zone_id
  name    = "erp.mohammadisareehouse.com"
  type    = "A"
  ttl     = 60
  records = ["172.31.41.250"]   # Odoo private IP (discovered in audit)
}
```

### `modules/api_ec2/main.tf` (abbreviated)

```hcl
resource "aws_instance" "api" {
  ami                    = var.ami_id
  instance_type          = var.instance_type
  subnet_id              = var.subnet_id
  vpc_security_group_ids = [aws_security_group.api.id]
  iam_instance_profile   = aws_iam_instance_profile.api.name

  root_block_device {
    volume_type           = "gp3"
    volume_size           = 30
    encrypted             = true
    delete_on_termination = false   # Explicit — do not lose data on termination
    tags = { Name = "api-server-root" }
  }

  metadata_options {
    http_tokens                 = "required"   # IMDSv2 only
    http_put_response_hop_limit = 1
  }

  user_data = templatefile("${path.module}/userdata.sh.tpl", {
    ssm_prefix = "/api/prod"
    region     = var.aws_region
  })

  tags = {
    Name        = "api.mohammadisareehouse.com"
    ProjectName = "mohammadisareehouse"
    Environment = var.environment
  }
}

resource "aws_eip" "api" {
  instance = aws_instance.api.id
  domain   = "vpc"
  tags     = { Name = "mdsaree-api" }
}

resource "aws_security_group" "api" {
  name        = "mdsaree-api-server"
  description = "API server: HTTPS inbound, outbound to Odoo + AWS"
  vpc_id      = var.vpc_id

  ingress {
    description = "HTTPS from internet"
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "HTTP (Certbot challenge + redirect)"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    description = "HTTPS outbound (Odoo API, S3, AWS, Let's Encrypt)"
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    description = "HTTP outbound (package updates, Certbot HTTP-01)"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = { Name = "mdsaree-api-server" }
}
```

### `variables.tf`

```hcl
variable "aws_region"     { default = "ap-south-1" }
variable "environment"    { default = "production" }
variable "project"        { default = "mohammadisareehouse" }
variable "instance_type"  { default = "t3.medium" }
variable "ami_id"         { description = "Amazon Linux 2023 AMI for ap-south-1" }
variable "vpc_id"         { description = "Existing default VPC ID" }
variable "subnet_id"      { description = "ap-south-1b subnet ID" }
variable "key_name"       {
  description = "EC2 key pair name (optional — prefer SSM Session Manager)"
  default     = null
}
```

### Terraform Workflow

```bash
# One-time bootstrap (manual)
aws s3api create-bucket --bucket mdsaree-terraform-state \
  --region ap-south-1 \
  --create-bucket-configuration LocationConstraint=ap-south-1
aws s3api put-bucket-versioning --bucket mdsaree-terraform-state \
  --versioning-configuration Status=Enabled
aws dynamodb create-table --table-name mdsaree-terraform-locks \
  --attribute-definitions AttributeName=LockID,AttributeType=S \
  --key-schema AttributeName=LockID,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST \
  --region ap-south-1

# Normal workflow
terraform init
terraform plan -var-file=terraform.tfvars
terraform apply -var-file=terraform.tfvars
```

---

## 8. GitHub Actions CI/CD Strategy

### Repository Structure

```
.github/
└── workflows/
    ├── api-ci.yml          # PR validation: lint + test
    ├── api-deploy.yml      # Push to main: build → ECR → deploy via SSM
    └── mobile-build.yml    # Push to main: EAS Build (Android + iOS)
```

### AWS Authentication (OIDC — No Long-Lived Keys)

GitHub Actions assumes an IAM role via OIDC. No `AWS_ACCESS_KEY_ID` or `AWS_SECRET_ACCESS_KEY` stored in GitHub Secrets.

**IAM Role for CI/CD:** `github-actions-mdsaree-api`

Permissions:
- `ecr:GetAuthorizationToken`, `ecr:BatchCheckLayerAvailability`, `ecr:PutImage`, etc. (ECR push)
- `ssm:SendCommand` (deploy via SSM Run Command)
- `ssm:GetCommandInvocation` (poll deployment status)

Trust policy restricts to `repo:quibler/mdsaree-app:ref:refs/heads/main` (only the main branch of the specific repo can assume this role).

### `api-ci.yml` — Pull Request Checks

```yaml
name: API CI

on:
  pull_request:
    paths:
      - 'backend/**'
      - '.github/workflows/api-*.yml'

jobs:
  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16-alpine
        env:
          POSTGRES_DB: msapi_test
          POSTGRES_USER: msapi
          POSTGRES_PASSWORD: test_password
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with: { python-version: '3.12' }
      - name: Install dependencies
        run: pip install -r backend/requirements.txt
      - name: Lint (ruff)
        run: ruff check backend/
      - name: Format check (black)
        run: black --check backend/
      - name: Run tests
        env:
          DATABASE_URL: postgresql+asyncpg://msapi:test_password@localhost:5432/msapi_test
          ODOO_BASE_URL: http://mock-odoo       # httpx mock in tests
          ODOO_API_KEY: test_key
        run: pytest backend/ -v --tb=short
```

### `api-deploy.yml` — Deploy on Push to Main

```yaml
name: API Deploy

on:
  push:
    branches: [main]
    paths:
      - 'backend/**'
      - 'docker-compose.yml'
      - '.github/workflows/api-deploy.yml'

permissions:
  id-token: write   # Required for OIDC
  contents: read

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Configure AWS credentials (OIDC)
        uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::606328517978:role/github-actions-mdsaree-api
          aws-region: ap-south-1

      - name: Log in to ECR
        id: ecr-login
        uses: aws-actions/amazon-ecr-login@v2

      - name: Build and push Docker image
        env:
          ECR_REGISTRY: ${{ steps.ecr-login.outputs.registry }}
          IMAGE_TAG: ${{ github.sha }}
        run: |
          docker build -t $ECR_REGISTRY/mdsaree-api:$IMAGE_TAG \
                       -t $ECR_REGISTRY/mdsaree-api:latest \
                       ./backend
          docker push $ECR_REGISTRY/mdsaree-api:$IMAGE_TAG
          docker push $ECR_REGISTRY/mdsaree-api:latest

      - name: Deploy via SSM Run Command
        env:
          INSTANCE_ID: ${{ vars.API_INSTANCE_ID }}   # Set as GitHub Actions variable
          IMAGE_TAG: ${{ github.sha }}
        run: |
          CMD_ID=$(aws ssm send-command \
            --region ap-south-1 \
            --instance-ids "$INSTANCE_ID" \
            --document-name "AWS-RunShellScript" \
            --parameters "commands=[
              'cd /opt/api',
              'aws ecr get-login-password --region ap-south-1 | docker login --username AWS --password-stdin $ECR_REGISTRY',
              'IMAGE_TAG=$IMAGE_TAG docker compose pull api',
              'IMAGE_TAG=$IMAGE_TAG docker compose up -d --no-deps api',
              'docker compose exec -T api alembic upgrade head',
              'docker system prune -f --filter until=48h'
            ]" \
            --query 'Command.CommandId' --output text)

          # Poll for result
          for i in $(seq 1 24); do
            STATUS=$(aws ssm get-command-invocation \
              --command-id "$CMD_ID" \
              --instance-id "$INSTANCE_ID" \
              --query 'Status' --output text 2>/dev/null || echo Pending)
            echo "[$i] Status: $STATUS"
            [ "$STATUS" = "Success" ] && exit 0
            [ "$STATUS" = "Failed"  ] && { echo "Deploy failed"; exit 1; }
            sleep 10
          done
          echo "Deploy timed out"; exit 1
```

### `mobile-build.yml` — EAS Build on Push to Main

```yaml
name: Mobile Build

on:
  push:
    branches: [main]
    paths:
      - 'mobile/**'
      - '.github/workflows/mobile-build.yml'

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - name: Install dependencies
        run: cd mobile && npm ci
      - name: Setup EAS
        run: npm install -g eas-cli
      - name: Build Android (APK for internal testing)
        env:
          EXPO_TOKEN: ${{ secrets.EXPO_TOKEN }}
        run: |
          cd mobile
          eas build --platform android --profile preview --non-interactive
      # Production iOS build (requires Apple credentials in EAS secrets)
      # - name: Build iOS
      #   run: eas build --platform ios --profile production --non-interactive
```

### Deployment Safety

| Risk | Mitigation |
|---|---|
| Bad deploy breaks API | Deploy is rolling — only the `api` service container is replaced; PostgreSQL and nginx are unaffected |
| Alembic migration fails | Migration runs after `docker compose up -d` (old container still running); if migration fails, the old container continues serving traffic — investigate before re-deploying |
| POS hours constraint | FastAPI deploys do not touch the Odoo EC2 — no POS impact. API restart takes ~3–5 seconds |
| Image rollback | ECR retains all tagged images; rollback = re-trigger deploy with previous `IMAGE_TAG` |

---

## 9. Monthly AWS Cost Estimate (New App Infrastructure Only)

> **Scope:** These figures cover only the new API server infrastructure. The existing Odoo EC2 is a separate, already-running cost and is not included here.

**Exchange rate:** 1 USD = ₹84 (approximate, December 2026)

### Confirmed Billing Strategy

**Month 1 — On-demand** while the app is validated in production.  
**Month 2 onwards — 1-year No-Upfront Reserved Instance** once the app is running correctly. Switch takes 2 minutes in the AWS console; savings begin from the next billing hour.

### Month 1 — On-Demand

| Resource | Specification | USD/month | INR/month |
|---|---|---|---|
| EC2 t3.medium | 2 vCPU, 4 GB, 730 hrs | $30.37 | ₹2,551 |
| EBS gp3 30 GB | Root volume (encrypted) | $2.86 | ₹240 |
| Elastic IP | Attached to running instance | $0.00 | ₹0 |
| S3 `mdsaree-api-backups-dr` | ~15 GB + requests | $0.52 | ₹44 |
| S3 `mdsaree-api-uploads` | ~20 GB + requests | $0.69 | ₹58 |
| ECR `mdsaree-api` | ~2 GB Docker images | $0.20 | ₹17 |
| Route 53 Private Hosted Zone | 1 zone | $0.50 | ₹42 |
| Data transfer out | ~10 GB/month | $0.00 | ₹0 (free tier) |
| SSM, DynamoDB, GitHub Actions | Free tiers | $0.00 | ₹0 |
| **Month 1 total** | | **$35.14** | **₹2,952** |

### Month 2 Onwards — After Switching to 1-Year Reserved

| Resource | USD/month | INR/month |
|---|---|---|
| EC2 t3.medium (1-yr No-Upfront Reserved) | $18.98 | ₹1,594 |
| EBS, S3, ECR, Route 53 (unchanged) | $4.77 | ₹401 |
| **Monthly total from month 2** | **$23.75** | **₹1,995** |

**Monthly saving vs on-demand:** ₹957/month  
**Annual saving vs staying on-demand:** ₹11,484/year

### Full 12-Month Cost (New App Only)

| | Total INR |
|---|---|
| Month 1 (on-demand) | ₹2,952 |
| Months 2–12 (Reserved, 11 months) | ₹21,945 |
| **12-month total** | **₹24,897** |
| Equivalent if on-demand all year | ₹35,424 |
| **You save over the year** | **₹10,527** |

### Cost Growth Projections

| Month | Event | Additional monthly cost |
|---|---|---|
| Month 1 | Launch on-demand | ₹2,952 |
| Month 2 | Switch to Reserved | ₹1,995 (−₹957) |
| Month 6 | S3 uploads grow to 50 GB | +₹60 |
| Month 12 | S3 uploads grow to 100 GB | +₹120 |

None of the anticipated growth scenarios require new AWS services or significant re-architecture within the first year.

---

## 10. Future Scaling Approach

The following scaling steps are ordered by cost and complexity. Each step is independent — skip steps that don't apply.

### Step 1: Vertical Scale (Minimal Disruption)

**Trigger:** CPU consistently >60% peak or memory >80% utilised  
**Action:** Stop instance → change type → start  
**Cost impact:**

| Upgrade | New monthly cost | INR delta |
|---|---|---|
| t3.medium → t3.large (2 vCPU, 8 GB) | +$30/mo | +₹2,520/mo |
| t3.medium → t3.xlarge (4 vCPU, 16 GB) | +$91/mo | +₹7,644/mo |

### Step 2: Separate PostgreSQL (Read-Heavy)

**Trigger:** Database connections become the bottleneck (>40 of 50 max connections consistently used)  
**Action:** Migrate `msapi_prod` to a t3.micro RDS PostgreSQL instance (the user confirmed no RDS for initial launch — this is a future option only)  
**Cost impact:** ~+₹1,200/month for db.t3.micro Multi-AZ

### Step 3: Add Redis Cache (High Read Traffic)

**Trigger:** Product/catalogue reads causing Odoo load >50% average  
**Action:** Add ElastiCache Redis `cache.t3.micro` to the same VPC  
**Cost impact:** ~+₹900/month  
**Benefit:** FastAPI product cache moves from PostgreSQL to Redis; eliminates DB reads for hot paths

### Step 4: Application Load Balancer + Second EC2

**Trigger:** Single-instance availability is a business risk; or traffic requires >4 vCPU  
**Action:** Add ALB (₹1,200/month), second EC2, deploy in ap-south-1b  
**Requires:** Stateless FastAPI (JWT auth, no local session state — already designed this way), shared S3 for uploads

### Step 5: Containerise to ECS Fargate

**Trigger:** Team grows and operational complexity of EC2 management becomes a burden  
**Action:** Migrate Docker Compose to ECS Task Definitions; ALB already in place (Step 4)  
**Benefit:** Auto-scaling, no OS patching, rolling deploys built-in  
**Cost impact:** Roughly cost-neutral vs EC2 + ALB at equivalent CPU/RAM

### What We Are Not Doing (and Why)

| Approach | Why Not |
|---|---|
| Kubernetes | Operational overhead far exceeds the needs of a 2-service app at this scale |
| RDS (initial) | PostgreSQL in Docker is proven (Odoo pattern), cheaper, and sufficient for this workload |
| Multi-region | Latency from Mumbai to Kuwait is ~100ms — acceptable; multi-region adds ~₹8,000/month complexity |
| Microservices split | FastAPI + PostgreSQL is already the right level of decomposition; splitting further adds network hops with no benefit |

---

## 11. Constraints and Non-Goals

### Hard Constraints (from requirements)

| Constraint | Impact on design |
|---|---|
| Do not modify Odoo EC2 | Route 53 private hosted zone used for private routing (AWS resource, not Odoo instance change); Odoo SG not modified |
| No RDS | PostgreSQL runs in Docker on new EC2 |
| No Kubernetes | Docker Compose on EC2 |
| Minimal cost | t3.medium (no bigger), Reserved Instances after month 1, S3 for all storage |
| React Native + Expo | EAS Build for CI; OTA updates for JS-only changes |
| S3 for documents and backups | Two new buckets; uploads bucket with CORS for presigned URL pattern |

### POS Live-Hour Constraint (Inherited from Odoo)

The existing Odoo POS is live during shop hours. The FastAPI service is on a **completely separate EC2** — a FastAPI restart, container update, or EC2 reboot has zero impact on Odoo. This is the primary architectural reason for the separate instance.

### Items Not Covered in This Document

- Odoo API key creation (manual step, documented in Section 5)
- DNS record creation at the registrar (manual step)
- SSL certificate issuance via Certbot (covered in runbook, same process as Odoo)
- Mobile app store submission (EAS Submit, separate process)
- Odoo user and permission configuration for the `api-bridge` service account
- Monitoring / CloudWatch dashboards (follow-on)
- WAF rules (follow-on, if bot traffic becomes an issue)

---

*Architecture plan prepared 2026-12-05 — no AWS resources have been provisioned or modified.*
