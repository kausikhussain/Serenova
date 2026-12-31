# Security & Privacy Posture

- **Honest Concept-Only Booking**: By default, [`submitViewingRequest()`](../src/services/booking.ts) executes locally with zero network requests, zero cookies/analytics with form values, and zero persistent personal data storage, displaying `"PREMIER REAL ESTATE is a fictional architectural concept created as an interactive digital experience. No real property listing or booking service is provided."`
- **No Exposed Secrets**: Frontend uses no secret keys (`VITE_*` public configuration only in [`.env.example`](../.env.example)).
- **URL Parameter Hygiene**: [`hydrateFromUrl()`](../src/store/experience-store.ts) accepts only `unit`, `room`, `view`, `spot`, and `time`, strictly validating against known residence/room IDs and clamping minutes; personal form data is never placed in URLs.
- **Hardened HTTP Headers**: Configured in [`vercel.json`](../vercel.json) (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`).
- **Diagnostics Isolation**: [`DevDiagnostics.tsx`](../src/ui/DevDiagnostics.tsx) is gated on `import.meta.env.DEV` and excluded from production views.
