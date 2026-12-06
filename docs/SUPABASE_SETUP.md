# Supabase setup

Student authentication, profiles, marketplace listings, saved items, transaction requests, wanted requests, and in-app notifications use Supabase when configured. The public landing page remains available without it; protected student routes fail closed. Impact and semester-switch experiences remain browser-local previews.

## Required configuration

1. Create a Supabase project and keep its database password and service-role/secret key in a password manager.
2. Copy `.env.example` to `.env.local`.
3. Set only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` using the project's public URL and anon/publishable key. These browser values are not secrets; database policies are the security boundary.
4. Never add a service-role key, database password, or other privileged credential to a `VITE_*` variable or browser bundle.
5. Add the local and deployed confirmation/reset callback URLs to Supabase Auth's allowed redirect URLs. `supabase/config.toml` lists the local development URLs and the GitHub Pages routes.
6. Require email confirmation in Supabase Auth and set the password policy to at least 8 characters. Configure SMTP and appropriate rate limits before production.
7. Apply the migrations before allowing registration. The email domain allowlist is empty by default, so registration deliberately fails until an authorized project owner configures it.

Without both browser environment values, forms are disabled and protected routes display a backend-configuration notice. If only one value is present, application startup fails rather than silently using a partial setup.

## University eligibility setup

The migration creates `public.allowed_university_domains` with RLS enabled and no client policies or grants. It is empty by default, so registration fails closed until an authorized project owner adds the institution-approved domain using the Supabase SQL Editor:

```sql
insert into public.allowed_university_domains (domain)
values ('replace-with-the-approved-university-domain');
```

Do not guess or add a campus domain without institutional approval. An allowlisted, email-confirmed address proves control of that email address; it does **not** prove current enrollment. Obtain an authoritative student-verification policy before calling this production-grade university verification.

The `auth.users` trigger rejects registration and email changes outside the allowlist. It derives verification state from Supabase Auth's email-confirmation timestamp and the protected domain table. The client cannot write `profiles.role`, `verification_status`, or `verified_at`; the profile trigger ignores role or verification claims in user metadata. Assign moderator/admin roles only through an authorized, audited server-side administrative process or the Supabase SQL Editor.

## Authentication and profiles

- Registration uses Supabase Auth and collects full name, university email, password, department, program, academic year, private campus/hostel information, and an optional profile photo.
- The database auth trigger rejects incomplete registration metadata as well as non-allowlisted email domains, so these checks do not depend on the React form.
- Email confirmation must be enabled in the Supabase project. Unconfirmed or non-allowlisted users cannot enter protected routes; the database's `is_verified_student()` checks also enforce this on protected data.
- Sign-in, resend-confirmation, forgot-password, and reset-password actions call Supabase Auth directly. Reset/confirmation links return to `/reset-password` and `/verify`.
- Profile edits write to the authenticated student's own `profiles` row. Database column grants prohibit changing role or verification state.
- `student_public_profiles` is a restricted projection for verified students. It omits email, role, verification state, and campus/hostel information. It exposes the basic profile and a ReUse Score defined as the count of completed reuse activities.
- Profile photos use a private `profile-photos` bucket. JPEG, PNG, and WebP files are signature-checked and limited to 3 MiB. Registration photos are held temporarily in that browser's IndexedDB until the confirmed student signs in; the temporary copy expires after seven days and is deleted after successful upload. If verification happens in a different browser/device, the student can choose the photo again from their profile. Storage policies require a verified account and owner-scoped paths. Other verified students receive only signed URLs for the photo currently attached to a verified profile.
- A user's email remains in Supabase Auth. Do not copy it or private campus details into the public profile.

## Database and policy tests

Install the Supabase CLI using its official installation instructions if it is not already available, then run:

```sh
supabase start
supabase db reset
supabase test db
```

The migrations create the schema, constraints, indexes, triggers, RPCs, private image buckets, and RLS policies. The marketplace upgrade migration adds original value, handover location, availability details, lending duration, full-text search, and the completed/archived listing lifecycle. Categories are database rows; an administrator can extend or deactivate them through the Supabase SQL Editor or an approved admin client. `supabase/tests/database.test.sql` contains pgTAP checks for RLS, profile visibility, untrusted role metadata, approved email domains, self-only profile edits, verified-email gating, listing metadata/search, saved items, and archive behavior. For a hosted project, review and apply migrations through the project's approved deployment process; do not casually reset a production database.

The frontend build/typecheck verifies the application code but cannot test Auth email delivery, project callback settings, domain policy, or expired-session behavior without a configured Supabase project. After configuration, verify these flows with test accounts:

1. Register with an approved domain and confirm the email; verify profile fields and protected route access.
2. Attempt registration with a non-approved domain and confirm the server rejects it.
3. Sign in before confirmation and confirm protected routes remain unavailable; resend the confirmation.
4. Try an incorrect password, then a valid password.
5. Request a reset email, use a valid reset link, and confirm an expired link is rejected.
6. Sign out, reload a protected route, and confirm it returns to sign-in; allow a session to expire and confirm refresh/re-auth behavior.
7. Attempt to update another student's profile or change your own role/verification state; both must be denied.
8. Upload an invalid, oversized, and valid photo; confirm only verified users can upload/read photos and that the photo previews correctly.
9. Publish a wanted request, verify same-category and keyword matches (including budget/condition/method scoring), and confirm both sides receive a notification when a matching listing/request is published. Edit, close, and delete requests using the owner account; confirm another student cannot manage them.

## Included services

- `src/app/`, `src/pages/`, and `src/components/` separate routing, screens, and shared UI.
- `src/hooks/`, `src/services/`, `src/config/`, `src/lib/`, `src/data/`, and `src/types/` separate state hooks, backend operations, configuration, client utilities, preview data, and contracts.
- `src/config/environment.ts` validates optional public Supabase configuration.
- `src/lib/supabase.ts` owns the typed singleton client; no service credentials exist in browser code.
- `src/hooks/useSupabaseSession.ts` exposes auth session/loading/error state.
- `src/services/auth.service.ts`, `profiles.service.ts`, and `profile-photos.service.ts` implement Auth, profile, and private photo operations.
- `src/services/listings.service.ts` loads filterable listings, seller summaries, signed image URLs, saved items, and owner listing-management operations.
- Listing photos use the private `listing-images` bucket. JPEG, PNG, and WebP files are signature-checked, limited to 5 MiB each, and signed URLs expire after one hour. The listing editor supports up to five photos, previews, removal, and cleanup errors.
- `src/types/database.types.ts` contains the generated-style schema contract.

Transaction requests and listing state use database rows and RPCs. Acceptance reserves a listing atomically; both participants must confirm handoff before the listing is marked completed and activity/notification rows are created. Owner deletion is a soft archive; archived/completed listings remain in history and are removed from saved-item references. Lending return/overdue handling remains out of scope until product rules are decided.

## Want Board and matching

The `20261207000000_want_board_matching.sql` migration extends `wanted_requests` with condition and transaction-method preferences, an optional maximum budget/currency, required date, additional notes, and an indexed full-text document. Verified students can read open requests and manage their own requests; database row-level security enforces ownership for edits, closing, and deletion.

Matching is deterministic keyword and preference scoring, not an AI model. The reusable `src/services/matching.service.ts` ranks candidates with these weights: category 35%, title/description keyword overlap 35%, budget 12%, condition 8%, and transaction method 10%. An omitted optional preference receives its full weight; listings over budget or unavailable listings are excluded. Each result shows its percentage and the reasons that contributed. Wanted-request and listing queries use category indexes and full-text search, with a 48-row cap on each candidate query; only the top 12 listing matches are hydrated with profile and image data.

Database triggers check matching open requests when a request is published/edited and when a listing becomes or remains available after relevant edits. They create recipient-scoped in-app notifications with direct links to the listing and wanted request. These are not email notifications.

## Not yet configured or complete

- No Supabase project URL/key or campus domain has been provided; live backend connections, migrations, pgTAP tests, Auth flows, marketplace behavior, and email delivery have not been verified from this workspace.
- The repository's GitHub Pages deployment does not include credentials. Auth will remain unavailable there until public project configuration is provided at build time and migrations, redirect URLs, SMTP, and the approved domain are configured.
- The email-domain check is not an authoritative enrollment verification method.
- Impact and semester-switch pages continue to use local preview data even when Supabase Auth is enabled.
- No production admin provisioning workflow, account deletion/retention policy, moderation operator, or hosted migration pipeline has been selected.
