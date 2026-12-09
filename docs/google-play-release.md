# Google Play release setup

The Android app packages its interface locally with Capacitor. App data and authentication still use the configured Supabase project.

## Play Console

1. Create the Android app with package name `com.sahav2.app`.
2. Create subscription products `saha_pro_aylik` and `saha_pro_yillik`, with their monthly and annual base plans, prices, and regional availability.
3. Grant a Google Cloud service account access to the Play Console app and enable the Google Play Android Developer API for its project.
4. Create the Play app signing/upload key, build and upload the signed Android App Bundle, and finish the required Play listing, testing, and policy declarations.

## Supabase purchase verification

1. Store the service-account JSON as the Supabase Edge Function secret `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON`. Do not put the JSON, private key, or service-role key in client code.
2. Deploy `supabase/functions/verify-google-play-purchase` to the same Supabase project used by the app.
3. Apply database migrations through the project's controlled Supabase migration workflow; Android builds do not run database migrations.
4. Verify a purchase using a Play internal-testing track before publishing. The app validates the package as `com.sahav2.app`; changing the Play package name requires updating the verifier too.

Google Play requires its billing system for digital subscriptions and app features in Play-distributed apps. See [Google Play payments policy](https://support.google.com/googleplay/android-developer/answer/9858738).
