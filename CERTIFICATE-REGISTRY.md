# Goat Journey Academy QR verification & honor roll

This isolated feature attaches to the current Next.js Academy site, not Goat Journey Lab.
It is disabled by default. No learner data, test data or secret belongs in Git.

## Routes
- `/verify/[token]` standalone no-cache, no-index bilingual verification page.
- `/verify/[token]/pdf` original PDF download only for valid credentials with explicit download consent.
- `/verify` token entry; sequential serials alone cannot enumerate private credentials.
- `/honor-roll` paginated/searchable public list of valid opt-in credentials only. Unlisted verification is separate.
- `/api/academy-certificates` authenticated owner-device GET readiness and POST publication/revision.

## Staged activation
1. Use a dedicated certificate registry Supabase project/database (or a specifically approved isolated Academy schema); never Lab production. Run `supabase-certificate-registry.sql` against a test database first. It grants access only to service_role, RLS is enabled, publication RPC is invoker-only.
2. In a protected Vercel Preview use the dedicated registry API URL and server-only secret. Generate an independent random high-entropy owner-device token (32 random bytes); retain the raw token securely with the owner and configure its SHA-256 hex digest on Vercel. No token, service secret or PDF is exposed in client bundles.
3. Set `GJA_CERT_REGISTRY_URL`, `GJA_CERT_REGISTRY_SECRET`, `GJA_CERT_OWNER_TOKEN_SHA256`, and `GJA_CERT_PUBLISH_ENABLED=1` in the protected target environment; keep Preview and Production registries/keys separate. When using an explicitly approved isolated table in the existing Academy database, configure Production only; Preview remains disabled. Do not reuse Lab or private app backup credentials.
4. Verify unauthorized 401, denied CORS, no public data access, unique serial/token, no-index/no-store, revocation and consent withdrawal. Take a database backup before the production migration and obtain owner approval for production changes.
5. After production deployment, confirm `https://www.goatjourney.online/verify` and `/honor-roll` plus authenticated API readiness. In the Academy tablet app enter the independent owner token. It will not create an official public QR until the authenticated readiness response confirms the exact official domain.
6. New real issuance defaults to publishing unlisted verification after owner approval on a connected app. Honor roll and PDF downloads require separate recorded individual permission. Opt-outs are saved and synchronized; withdrawn publication flags remove the honor row or PDF access. An offline update remains pending, and the public page states last confirmed update. Never create fake certificates in production.

## Tests
Build using existing lockfile (`npm ci`, `npm run typecheck`, `npm run build`). SQL and HTTP test scripts under qa/certificates use synthetic PGlite and a local PostgREST-shaped test service isolated from real Supabase. Set PGLITE_MODULE, PLAYWRIGHT_MODULE, CHROME_EXECUTABLE and GJA_TEST_PDF to local test-only packages/executable and a clearly marked sample PDF. No new application dependencies. The screenshot outputs are test-only and must not be committed to a public repo.
