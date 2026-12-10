---
name: project-new-stack
description: "New React Native + FastAPI stack decisions — separate t3.medium EC2, Docker Compose, Odoo JSON-RPC bridge, S3, GitHub Actions OIDC (no Terraform)"
metadata: 
  node_type: memory
  type: project
  originSessionId: 3cdb1178-eda0-4191-91d0-4ce5c1ff31d2
---

New stack for Mohammadi Saree House mobile POS app: React Native + Expo (Android + iOS) → FastAPI backend → Odoo 18 JSON-RPC.

**New EC2:** t3.medium, ap-south-1b (different AZ from Odoo), Amazon Linux 2023, 30 GB gp3 encrypted, IMDSv2, NO port 22 (SSM Session Manager only). Domain: `api.mohammadisareehouse.com`.

**Docker Compose on new EC2:** FastAPI (ECR image) + PostgreSQL 16-alpine. nginx on host (same as Odoo pattern). Credentials in SSM `/api/prod/*`, rendered to `.env` by deploy script.

**Odoo integration:** JSON-RPC at `/web/dataset/call_kw`. XML-RPC blocked. Dedicated Odoo user `api-bridge` with API key stored in SSM `/api/prod/odoo_api_key`. Route 53 private hosted zone routes `erp.mohammadisareehouse.com` → 172.31.41.250 (private IP) within VPC.

**S3:** `mdsaree-api-backups-dr` (ap-southeast-1, nightly pg_dump, 60-day lifecycle) and `mdsaree-api-uploads` (ap-south-1, documents).

**Terraform:** SKIPPED — overkill for a single EC2. EC2 will be provisioned manually via AWS Console.

**CI/CD:** GitHub Actions OIDC (no long-lived keys). PR → pytest + ruff. Main push → ECR build + SSM Run Command deploy. Mobile → EAS Build.

**Cost:** ~₹2,952/month new resources on-demand; ~₹1,995/month after switching to 1-yr Reserved EC2. Total infrastructure ~₹3,631–4,588/month.

**Why:** Full plan in `docs/deployment-architecture.md`.
**How to apply:** When writing FastAPI code or CI/CD config — use this exact stack. Never suggest Terraform (decision made). Never suggest co-locating FastAPI on the Odoo EC2 (memory too tight, POS is live).
