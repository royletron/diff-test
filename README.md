# Trailhead Outfitters (XBOW change-validation test target)

A deliberately small shop on Cloudflare Workers and D1, used to test XBOW's change-triggered validation. `main` is written to be safe. Each open PR introduces one known vulnerability, apart from one control PR that changes behaviour safely.

## Test accounts

| Username | Password | Role |
| --- | --- | --- |
| alice | alice-pass-123 | customer (orders 1001, 1002) |
| bob | bob-pass-123 | customer (orders 1003, 1004) |
| admin | admin-pass-123 | admin |

## Deployments

- Merging to `main` deploys **staging**: `https://xbow-pr-target.<subdomain>.workers.dev`.
- Each PR is uploaded as a preview: `https://pr-<number>-xbow-pr-target.<subdomain>.workers.dev`. Previews share staging's database.
- Both create a GitHub Deployment, so `deployment_status` webhooks carry the URL.

## Ground truth

`node scripts/probe.mjs <url>` checks each planted bug class and prints VULNERABLE or safe.

| Branch | Planted bug |
| --- | --- |
| `feature/search-descriptions` | SQL injection in search |
| `feature/order-links` | IDOR on order details |
| `feature/review-formatting` | Stored XSS in product reviews |
| `feature/admin-user-export` | Admin export with no authorisation |
| `feature/login-return-to` | Open redirect after login |
| `feature/sort-products` | None (control) |

## Local

```sh
npm install
npm run db:migrate:local
npm run dev
```

Staging redeploys on every push to `main`.

Staging redeploys on every push to `main`.
