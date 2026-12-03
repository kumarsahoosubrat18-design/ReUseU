# ReUseU Technical Architecture

## 1. Architecture goals

- Deliver a responsive web MVP with React, TypeScript, Vite, Tailwind CSS, React Router, Lucide React, Supabase, PostgreSQL, and Recharts where analytics charts are approved.
- Keep authorization and lifecycle rules server-enforced.
- Minimize personal data and avoid exposing private contact information.
- Prefer straightforward, testable modules over premature service decomposition.
- Build from existing project/package files when implementation begins; inspect them and choose mutually compatible stable versions rather than blindly installing latest packages.

## 2. System context

```text
Student browser
  React + TypeScript + Vite + Tailwind + React Router
       | Supabase client (session-aware, public anon key only)
       v
Supabase Auth ---- PostgreSQL (RLS, constraints, migrations)
       |                  |
       |                  +-- listings, requests, reports, notifications
       +-- Storage (listing images, private by default)
       |
       +-- Edge Functions only for operations that cannot safely be expressed
           with RLS/SQL or require trusted secrets/external delivery

Optional later: email provider / analytics export (approved and privacy-reviewed)
```

The frontend is an untrusted client. The Supabase anon/publishable key may be present in browser configuration; service-role keys, database passwords, and provider secrets must never be shipped to the client.

## 3. Frontend structure

Suggested structure (adapt to the existing repository rather than creating duplicate conventions):

```text
src/
  app/                 router, providers, route guards, error boundary
  features/
    auth/              sign-in, verification, session/profile state
    listings/          catalogue, detail, create/edit, owner inventory
    requests/          submit, inbox/outbox, detail, transitions
    notifications/     list, unread state
    reports/           report form and restricted moderation screens
    settings/          profile and account actions
  components/          shared accessible UI primitives
  lib/                 Supabase client, config validation, shared utilities
  types/               generated database types and domain types
```

### Frontend conventions

- React Router routes are organized around public, authenticated, verified-student, and moderator access; route guards improve UX but do not grant security.
- Keep data access close to feature modules or use a small typed repository layer. Avoid a client-side duplicate of authorization/business rules.
- Generate TypeScript database types from Supabase migrations and use typed query helpers.
- Use local component state for forms and UI state. Introduce a server-state/cache library only if the existing project already uses one or concrete needs justify it.
- Validate user inputs on the client for feedback and independently on the database/server for enforcement.
- Configure Vite environment variables with explicit startup validation. Browser variables may contain only public endpoint/key values.
- Tailwind design tokens should support responsive layouts, visible focus, contrast, and a consistent status palette.
- Lucide React icons supplement labeled controls; icons alone do not provide accessible names.
- Recharts is not needed for core workflows. Use it only for approved admin/analytics views, with accessible textual summaries and privacy-protected aggregates.

## 4. Backend and data access

### Supabase Auth

Use Supabase Auth for identity/session lifecycle, with the specific provider and student verification flow chosen by the product owner. Store app-specific display/eligibility data in a profile table rather than trusting client-supplied JWT metadata for authorization. If a custom verification operation requires secrets or a trusted callback, implement it with a Supabase Edge Function and persist the result through a narrowly scoped server operation.

### PostgreSQL

PostgreSQL is the source of truth for profiles, listings, requests, notifications, and reports. Use versioned SQL migrations for schema, constraints, indexes, policies, and safe RPC functions. Do not apply schema changes manually only in the hosted dashboard.

Prefer direct Supabase queries protected by RLS for ordinary CRUD. Use a Postgres function/RPC for multi-row state transitions that must be atomic, such as accepting a request and reserving a listing. Use Edge Functions for trusted third-party calls (such as sending email) or workflows that must not execute with client authority.

### Storage

Store listing images in a dedicated bucket. Enforce file size/content type limits in the application and storage policy; consider actual content inspection before public exposure. Use object paths keyed by listing/owner identifiers, authorize upload/delete against ownership, and avoid storing sensitive documents or identity evidence in a public bucket. If eligibility proof must be retained, define retention and access controls before implementing it.

## 5. Authentication, permissions, and security

- Require authentication and verified eligibility for listing mutations and requests.
- RLS must be enabled on every exposed application table. Define policies per operation and test them as anonymous, ordinary student, owner/requester, and moderator.
- A student may read only data permitted by product visibility policy, mutate their own profile/listings, and read/update their own notification state.
- Listing owners can read/manage requests for their own listings; requesters can read/manage requests they submitted. Neither may alter the other party's request fields.
- Only a server-controlled moderator role can administer reports or remove another user's content. Do not allow the browser to set role/verification flags.
- Protect request transitions with database constraints and an atomic transaction/RPC to prevent double acceptance and races.
- Use least privilege for function execution, storage policies, SQL grants, and service credentials. Never expose the Supabase service-role key.
- Validate and constrain text lengths, enum values, image types/sizes, and user-supplied identifiers. Render user content as text; avoid unsafe HTML.
- Rate-limit abuse-prone operations (auth challenges, report/request creation) with a suitable server-side mechanism; do not rely on client throttling.
- Apply CSRF/session protections appropriate to the chosen Supabase auth configuration; do not place long-lived credentials in local application code.
- Log security-relevant administrative/state transitions without recording passwords, tokens, private messages, or unnecessary personal data.
- Establish privacy notice, terms, retention/deletion, incident response, and jurisdiction requirements before production launch.

## 6. Application flows

### Sign-in and eligibility

1. Browser authenticates through the selected Supabase Auth provider.
2. Verification workflow confirms the institution-approved eligibility criterion.
3. Trusted backend persists `verification_status` and `verified_at`; a user cannot update these fields.
4. RLS uses trusted profile status (or a carefully maintained server-controlled claim) to gate student actions.
5. Account recovery and deletion follow the chosen provider and retention policy.

### Listing publication

1. Frontend validates required fields for selected mode and uploads images to owner-scoped storage.
2. Listing row is inserted/updated only by its owner; database validates status, mode-specific values, and limits.
3. Listing becomes searchable only when active and visible under approved policy.
4. Storage cleanup for removed images/listings must be explicit and retryable; avoid orphaned object accumulation.

### Search

Use indexed PostgreSQL filtering and full-text search for initial catalogue scale. Return only listing fields intended for discovery, with stable pagination ordering. Do not return private email, phone, or verification evidence. Add trigram/fuzzy search or an external search system only when real usage demonstrates the need.

### Request/transaction

An atomic server-side transition checks eligibility, ownership, active listing state, request status, and reservation conflict. It records actor and timestamps. Notifications are created transactionally where practical or via a reliable outbox pattern if delivery becomes asynchronous. A client cannot mark a request accepted/completed by directly updating a status column.

### Notifications

Persist in-app notifications as records with recipient, event type, target, creation/read timestamps. Derive messages from trusted event data; do not allow arbitrary recipients. Email/push delivery is optional and requires consent, verified contact channel, retry handling, and privacy review.

### Analytics

Start with aggregate counts and server-side event definitions. Avoid personally identifiable analytics and raw content. Admin charts, if approved, should use role-gated aggregate queries/views and Recharts. Define retention and consent before adding third-party analytics.

## 7. Routing and page map

Example route groups (final URLs can be selected during implementation):

```text
/                     landing
/auth/sign-in         sign in
/auth/sign-up         registration
/auth/verify          eligibility/verification status
/marketplace          catalogue/search (visibility policy applies)
/listings/new         create listing [verified]
/listings/:id         listing detail
/listings/:id/edit    edit own listing [owner]
/my/listings          own listings [verified]
/requests             received/sent request views [verified]
/requests/:id         request detail [participant]
/notifications        notifications [verified]
/settings             profile/account settings [authenticated]
/admin/reports        report queue [moderator]
```

All route-level restrictions are duplicated in RLS/backend policies.

## 8. Testing and quality strategy

- Unit tests: form/domain validation, status transition helpers, formatting, permissions presentation.
- Component tests: accessible controls, loading/empty/error states, mode-specific forms.
- Integration tests against a local Supabase stack or isolated test database: constraints, RLS, RPC atomicity, Storage policies.
- End-to-end tests: eligibility gate, create/search listing, request and owner decision, listing conflict, report workflow.
- Security regression tests: anonymous access, cross-student reads/writes, forged role/verification, double acceptance, object ownership.
- Type-check, lint, production build, and migration checks in CI.
- Do not use production personal data in tests; seed deterministic synthetic accounts.

## 9. Deployment and operations

- Environments: local development, staging, production; separate Supabase projects and credentials.
- CI validates formatting/lint, typecheck, tests, and build; migrations are reviewed and applied in order.
- Configure secrets only in the deployment platform/Supabase secret store. Keep `.env` files out of version control and provide a safe `.env.example`.
- Add structured error logging and basic uptime/database/storage monitoring. Define backups, restore tests, and incident ownership before launch.
- Use feature flags/configuration only where a real rollout decision needs one; avoid adding generalized configurability prematurely.

## 10. Technical risks and mitigations

| Risk | Mitigation |
|---|---|
| University verification does not prove active student status | Select an authoritative verification policy; represent pending/verified/rejected states and avoid overclaiming assurance. |
| RLS policy gaps expose profiles, requests, or images | Enable RLS by default, write role-matrix tests, review policies and Storage access before launch. |
| Concurrent request acceptance reserves the same item twice | Use atomic database transaction/conditional transition and concurrency tests. |
| Listing images contain abuse or private information | Restrict upload types/sizes, moderation/report process, private-by-default storage, deletion and retention rules. |
| Disputes or in-person handoffs create safety concerns | Agree on safe-handoff guidance, reporting escalation, contact disclosure rules, and platform liability before launch. |
| Ambiguous exchange/lending rules make schema brittle | Confirm mode-specific requirements and terminal states before migration design; keep statuses explicit. |
| Supabase provider/plan behavior changes | Pin compatible dependencies, document required platform features, test staging migrations and auth flows. |
| Email delivery is unreliable or leaks information | Keep in-app notification source of truth; if email is approved, use an outbox, retries, minimal content, and verified destinations. |
| Analytics overcollects student data | Approve event inventory, aggregation, consent, and retention; avoid content and direct identifiers. |

## 11. Decisions before implementation

Resolve the product decisions in `PRODUCT_SPEC.md`, especially eligibility, contact/coordination, exchange fields, quantity, and transaction transitions. Then inspect the actual repository and select compatible versions of React/TypeScript/Vite/Tailwind/Supabase/Router/testing tools; no dependencies should be installed as part of this planning task.
