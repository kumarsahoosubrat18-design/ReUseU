# ReUseU Development Roadmap

## 1. Delivery principles

- Build only confirmed scope; resolve product decisions in `PRODUCT_SPEC.md` before encoding business rules.
- Inspect the existing repository and package manifests before selecting or installing versions.
- Deliver small vertical slices, with database permissions and tests included alongside each capability.
- Use separate local/staging/production Supabase projects and synthetic test data.
- A phase is complete only when its acceptance checks pass; do not substitute a static mockup for a working flow.

## 2. Phase 0 — Product decisions and repository discovery

### Work

- Inspect existing files, scripts, dependency versions, formatting, tests, deployment setup, and git state.
- Confirm student eligibility method, listing visibility, profile fields, category ownership, mode-specific terms, quantity, coordination channel, request transitions, notifications, moderation, retention, and supported currency/region.
- Agree on MVP acceptance criteria, privacy/legal requirements, accessibility target, and admin operator.
- Convert this planning schema into a reviewed entity/state diagram and permission matrix.

### Acceptance

- Product owner has answered or explicitly deferred each decision in `PRODUCT_SPEC.md`.
- Requirements identify each role, page, lifecycle transition, validation rule, and failure case.
- Existing project conventions and compatible package versions are documented; no dependencies are installed before this discovery.

## 3. Phase 1 — Foundation and secure environments

### Work

- Establish or adapt React + TypeScript + Vite app, Tailwind, React Router, Lucide React, and test/build tooling consistent with inspected project state.
- Configure Supabase local/staging projects, environment validation, migrations, generated database types, lint/typecheck/test/build commands.
- Implement app shell, responsive navigation, shared accessible controls, error/loading/empty states, and route-level session handling.
- Create initial schema and migrations for profiles/institutions (as approved), categories, listings, requests, and RLS.
- Add seed data for synthetic local development only.

### Tests and acceptance

- Clean install/build, lint, type-check, and unit tests succeed.
- Migration applies from an empty local database and can be reset/reapplied deterministically.
- RLS test matrix proves anonymous and cross-user access are denied; owner and verified-user access behaves as specified.
- No privileged credentials are exposed in frontend bundles.

## 4. Phase 2 — Authentication and eligibility

### Work

- Implement selected sign-up/sign-in/recovery flow and verification status experience.
- Add trusted verification persistence, verified-student gating, and approved profile editing.
- Add account sign-out and deletion request/retention behavior.

### Tests and acceptance

- Pending, rejected, suspended, and verified accounts see correct access and recovery states.
- Client cannot forge verification or moderator/admin role.
- Auth integration tests cover session expiry, sign-out, verification failure, and unauthorized deep links.

## 5. Phase 3 — Listings and discovery

### Work

- Implemented mode/category/condition-specific listing forms, private multi-image uploads, and owner edit/pause/archive management.
- Implemented full-text catalogue search, category/condition/method filters, database sorting and pagination, listing details, seller profiles, and availability display.
- Implemented listing image ownership policies, signed image URLs, removal, and upload-failure cleanup.

### Tests and acceptance

- A verified student can publish, edit, pause/resume, and close only their own listing.
- Required fields differ correctly by approved mode; invalid values are rejected by both UI and database.
- Search excludes unavailable/unauthorized listings and never returns private contact/verification data.
- File type/size limits, ownership, and image cleanup are tested.

## 6. Phase 4 — Requests and transaction lifecycle

### Work

- Implement request submission and requester/owner views.
- Implement atomic accept/decline/cancel/complete actions and accepted-item reservation.
- Add request event history, status-specific UI, and conflict/error handling.
- Implement lending return states only if the lending lifecycle is approved for the MVP.

### Tests and acceptance

- Full requester-to-owner-to-completion flow succeeds with correct timestamps and events.
- A user cannot request their own listing or transition another party's request.
- Concurrent accept attempts cannot reserve one item twice.
- Paused/closed listing and stale request behavior matches the approved rules.
- Sale records do not imply payment; only approved handoff/transaction state is shown.

## 7. Phase 5 — Notifications and trust/safety

### Work

- Persist in-app notifications for request creation and all approved decision/transition events.
- Implement user reporting and restricted moderation queue/actions.
- Add approved handoff guidance, contact disclosure (if selected), privacy/terms links, and deletion handling.
- Add email delivery only if explicitly in scope; implement verified destinations, outbox/retries, and minimal-content templates.

### Tests and acceptance

- Notifications reach only the intended recipient and link only to authorized records.
- Read state is private to recipient; report details are not exposed to the reported party.
- Moderation access/action is role-gated, auditable, and tested.
- Email (if included) handles retries/failures without duplicating core state transitions.

## 8. Phase 6 — Analytics, hardening, and launch

### Work

- Implement approved, privacy-conscious operational metrics and Recharts dashboards only where useful.
- Run end-to-end flows and security regression suite against staging.
- Review RLS, Storage policies, dependency versions, accessibility, performance, error handling, backups, and deletion/retention.
- Establish support/moderation runbook, monitoring, incident response, rollback and migration procedure.

### Acceptance

- Agreed success metrics are queryable without exposing personal or item/request content unnecessarily.
- Keyboard, screen-reader, mobile, and contrast checks pass against the agreed accessibility target.
- Staging E2E and role-matrix tests pass; restore/migration rehearsal is documented.
- Production environment contains only approved features and correct institution verification policy.

## 9. Suggested work breakdown (implementation order)

1. Confirm policy and workflow decisions.
2. Inspect repository and choose compatible dependency versions.
3. Define schema, migration plan, RLS matrix, and synthetic test fixtures.
4. Build auth/eligibility gate.
5. Build listing creation, image management, and catalogue.
6. Build request lifecycle and concurrency protection.
7. Build notifications, reports, and moderation.
8. Add metrics, accessibility/security hardening, and launch operations.

Dependencies are intentional: auth/eligibility precedes student mutations; listing schema precedes discovery; requests depend on listings and atomic authorization; notifications depend on trusted state transitions; analytics depends on approved events and privacy rules.

## 10. Risks, release gates, and decision log

### Release gates

- No launch with unresolved university verification or privacy policy.
- No launch with untested RLS/Storage policy coverage.
- No public contact disclosure or payment representation without approved product/legal rules.
- No transaction workflow that can accept duplicate requests or show false completion.
- No analytics vendor/data export without an approved data inventory and retention policy.

### Decision log template

Record each decision with date, owner, decision, rationale, impacted schema/routes/policies, and migration/rollout implications. At minimum, document the ten unresolved decisions listed in `PRODUCT_SPEC.md`. When a decision changes after implementation, update product spec, architecture, schema, tests, and roadmap in the same change.
