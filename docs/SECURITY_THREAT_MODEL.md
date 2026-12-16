# Security threat model

## Scope

This review covers the Vercel web application, browser storage, Supabase Auth, Postgres/RLS, Edge Functions, and Google Play purchase verification code. It does not certify or change the Android APK. Browser-side checks improve handling and user awareness; authorization must remain enforced by Supabase policies or trusted server code.

## Assets and trust boundaries

- Account credentials, business/customer records, financial records, and Google Play purchase tokens.
- Browser and local IndexedDB are untrusted. The client uses a non-extractable AES-GCM key for cached user data, but same-origin script execution can still use that key.
- Supabase Auth identifies users. RLS and service-role Edge Functions are the data authorization boundary.
- Google Play is the billing authority. A client success state alone must never grant Premium access.

## Current controls in this repository

- Supabase client uses the public application key; elevated operations are isolated in Edge Functions.
- Edge Function helpers restrict browser CORS origins, mark responses `no-store`, reject oversized declared bodies, and set `nosniff`.
- Sensitive Edge Function paths use database-backed rate limiting. The rate-limit table is forced under RLS and its RPC is granted to `service_role`.
- Google Play purchase tokens are sent to `verify-google-play-purchase` for server verification before entitlement is reported.
- Cached user data is encrypted in IndexedDB with AES-GCM; account changes clear in-memory query state and cached account data.
- The UI now warns before sending likely card or credential data to Gemini and before saving likely card data in customer notes. This is a warning, not a data-loss-prevention guarantee.

## Main threats and response

| Threat | Control | Remaining limit |
| --- | --- | --- |
| Cross-account record access | Supabase Auth, RLS, identity-change cache cleanup | Each table and Storage bucket policy still needs production-side review |
| Script injection / malicious input | `sanitizeText`, safe JSON parsing, React text rendering, response headers | Sanitization is not a substitute for context-safe output encoding |
| Brute-force or function abuse | Supabase Auth protection and DB-backed Edge Function rate limits | Hosted Auth and function deployment settings must be checked in the live project |
| Purchase replay or forged receipt | Server-side Google Play API verification and unique purchase-token records | Google Play credentials, package/product configuration, and deployed function must be verified in production |
| Local device inspection | AES-GCM cache encryption and encrypted bank vault | Browser storage is not a hardware-backed secret store; XSS can access decrypted data |
| Accidental payment-card or password storage | Client warning on Gemini send/customer-note save | Users can bypass client warnings; do not store card security codes or passwords |

## Release checks

- Deploy and inspect Supabase migrations and Edge Functions through the authorized Supabase project; do not run them against a developer database.
- Confirm production RLS/Storage policies, Edge Function secrets, rate-limit RPC grants, and CORS origins.
- Confirm Google Play package/product IDs, service account access, subscription offers, acknowledgement, and refund/voided-purchase handling.
- Review Vercel deployment status and verify the production build before release.
- Android-specific integrity, Keystore, manifest, and Play Console checks belong to a separate native release review and are not claimed as complete here.
