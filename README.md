# northline/property

An English-first, D1-backed property marketplace for homes, rentals, shops, and offices. The Worker has three roles: house hunter, property owner, and the single configured admin account (`account@aliahad.com`).

## Local development

```bash
pnpm install
pnpm db:migrate
pnpm dev
```

For the production-like Worker preview:

```bash
pnpm preview
```

The local seed migration contains fictional inventory only. It is replaceable fixture data; production public reads fail closed when D1 is unavailable.

## Verification

```bash
pnpm cf-typegen
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm exec wrangler check
pnpm exec wrangler deploy --dry-run
pnpm db:migrate
pnpm preview
```

The integration suite applies every committed SQL migration through the Cloudflare D1 test fixture before exercising the Worker APIs.

## Cloudflare resources

Production resources:

- D1: `realestate-db`
- R2: `realestate-media`
- Cloudflare Images and Stream resources for public listing media
- Queues: `realestate-tasks-*` and `realestate-tasks-dlq-*`
- Email Service binding with the configured sender

The production resource IDs are committed in `wrangler.jsonc`. Set production secrets:

```bash
pnpm exec wrangler secret put SESSION_SECRET
pnpm exec wrangler secret put TURNSTILE_SECRET_KEY
pnpm exec wrangler secret put CF_IMAGES_API_TOKEN
pnpm exec wrangler secret put MAP_TILE_TOKEN
```

Configure `ENVIRONMENT`, `ADMIN_EMAIL`, `AUTH_EMAIL_FROM`, `CF_ACCOUNT_ID`, `MAP_STYLE_URL`, and `PUBLIC_MEDIA_ORIGIN` as vars. For local auth, copy `.dev.vars.example` to `.dev.vars` and replace the local secret. `SESSION_SECRET` is mandatory for production; there is no production fallback.

## Deployment runbook

1. Verify the Email Service sender, Images token, Stream binding, queues, and Turnstile site/secret.
2. Apply remote migrations before deploying code:

   ```bash
   pnpm db:migrate:remote
   ```

3. Smoke-test `/`, `/search`, a published listing, `/healthz`, `/api/health`, OTP, owner submission, admin moderation, media upload authorization, and queue processing.
4. Deploy with `pnpm deploy`.
5. Monitor Workers Logs, D1 errors, queue backlog/DLQ, Email Service delivery, Stream/Image processing, WAF events, and request-duration tails.
6. For rollback, deploy the previous known-good Worker version using `wrangler versions list` and `wrangler versions deploy <version-id>`. Do not roll back migrations; use a forward-compatible migration.

Verification documents are private R2 objects under `private/verification/<owner-id>/` and are only served to an authenticated admin. Establish a retention/deletion job before accepting real documents.

## Scope

V2 includes D1-backed search and publishing, OTP sessions, role and ownership checks, owner verification, listing lifecycle, favorites, bookings, asynchronous inbox messaging, Q&A, reports, moderation, marketing banners, R2 private documents, Images/Stream upload seams, MapLibre fallback/configuration, queue outbox processing, SEO, security headers, and structured request logs.

Payments, escrow, e-signature, MLS imports, third-party KYC, real-time chat, and AI recommendations remain outside this release.
