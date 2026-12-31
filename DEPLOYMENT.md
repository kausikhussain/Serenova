# Deployment & Release Guide — Premier Real Estate

## 1. Local Production Verification
Before deploying anywhere, run the complete verification gate:

```bash
npm ci
npm run typecheck
npm run lint
npm test
npm run build
npm run verify:release
```

## 2. Static Hosting Configuration
A ready-to-use [`vercel.json`](vercel.json) is included at the repository root:
- Immutable 1-year `Cache-Control` headers for hashed `/assets/*` bundles.
- Hardened HTTP security headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`).
- **Build Command**: `npm run build`
- **Output Directory**: `dist`

Equivalent Netlify settings:
- **Build command**: `npm run build`
- **Publish directory**: `dist`

## 3. Environment Variables & Booking Mode
See [`.env.example`](.env.example).
- By default, the application runs in **honest local concept preview mode** (`submitViewingRequest()` in [`src/services/booking.ts`](src/services/booking.ts)) with zero outbound network requests or database writes.
- No secrets are bundled in frontend code.
- If wiring a live viewing backend later, expose a server-side `POST /api/viewings` endpoint backed by PostgreSQL with server-side schema validation, idempotency key persistence, rate limiting, and origin checks, and update `submitViewingRequest()` inside [`src/services/booking.ts`](src/services/booking.ts).

## 4. Rollback
Static builds are immutable per commit/release: rolling back on Vercel or Netlify requires promoting the previous deployment artifact with zero database migrations involved in concept preview mode.
