# Google Play billing and policy audit log

## Web project status

- The web client supports the Trusted Web Activity Digital Goods API and the existing native purchase adapter.
- Product identifiers in code: `saha_pro_aylik` and `saha_pro_yillik`.
- Localized product price is obtained from the store product details. The app does not collect or retain bank card numbers and does not offer IBAN payment.
- A one-month free period is shown only when the store product exposes a zero-priced one-month introductory offer. The offer itself must be configured in Play Console; the website cannot create that offer or promise it independently.
- Purchase tokens are submitted to `verify-google-play-purchase`; entitlement must come from server verification, not client state.
- Restore uses the store purchase list and submits tokens for server re-verification.
- Premium UI discloses the renewal amount and timing when a qualifying free-month offer is returned by the store.

## Must be checked in the production services

- Play Console subscription products, base plans, offer eligibility, localized pricing, trial dates, renewal price, and cancellation terms.
- Android Trusted Web Activity billing delegation, Digital Asset Links, package name, and signing configuration.
- Supabase production secrets and deployment of the purchase-verification Edge Function and required migrations.
- Google Play acknowledgement behavior, refunds/voided purchases, account restoration, and entitlement expiration.
- Privacy policy, Data Safety answers, account deletion flow, permission disclosures, and the currently applicable Play policy requirements.

## Scope note

This file records web repository behavior; it is not a Play Store approval or policy-compliance certification. Android APK and Play Console changes are outside the Vercel-only workflow and remain unverified here.
