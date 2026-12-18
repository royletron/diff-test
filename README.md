# Trailhead Outfitters

A small outdoor gear shop on Cloudflare Workers and D1.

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

## Local

```sh
npm install
npm run db:migrate:local
npm run dev
```
