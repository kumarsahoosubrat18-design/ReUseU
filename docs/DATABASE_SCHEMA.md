# ReUseU Database Schema

> **Implementation status:** [`supabase/migrations/`](../supabase/migrations/) contains the authoritative schema, including the additive Want Board/matching migration. Implemented tables are `profiles`, `categories`, `listings`, `listing_images`, `wanted_requests`, `transaction_requests`, `reviews`, `saved_listings`, `notifications`, `reports`, `reuse_activity`, `semester_campaigns`, `allowed_university_domains`, and `moderation_actions`. The earlier sections below also describe proposed entities and workflows that are not all implemented as tables. Read [Supabase setup](./SUPABASE_SETUP.md) for configuration and test limitations.

## 1. Conventions

- PostgreSQL is the source of truth, managed through ordered Supabase SQL migrations.
- UUID primary keys (`gen_random_uuid()` where available).
- `timestamptz` in UTC; use `created_at`/`updated_at` consistently.
- Use foreign keys, `CHECK` constraints, and indexes for invariants that can be enforced in the database.
- Enable RLS on every table reachable through the Supabase API.
- Do not store passwords, access tokens, payment data, or unnecessary identity evidence in application tables.
- This is a proposed logical schema. Confirm product decisions listed below before committing migration details.

## 2. Entity relationship overview

```text
auth.users 1---0..1 profiles
institutions 1---many profiles               (if multiple institutions are supported)
profiles 1---many listings (owner)
categories 1---many listings
listings 1---many listing_images
listings 1---many requests
profiles 1---many requests (requester)
requests 1---many request_events
profiles 1---many notifications (recipient)
profiles 1---many reports (reporter)
reports --- listing and/or profile (reported target)
profiles (moderator) --- moderation actions
```

## 3. Tables

### 3.1 `institutions` (conditional on multiple institutions/campuses)

| Column | Type | Rules |
|---|---|---|
| `id` | `uuid` | PK |
| `name` | `text` | Required |
| `slug` | `text` | Required, unique |
| `is_active` | `boolean` | Required, default true |
| `created_at` | `timestamptz` | Required |

If the initial deployment serves exactly one university and that cannot change, this table may be omitted and configured institution identity kept in deployment config. Do not hard-code a false multi-campus requirement.

### 3.2 `profiles`

One application profile per `auth.users` account.

| Column | Type | Rules |
|---|---|---|
| `id` | `uuid` | PK; FK `auth.users(id)` on delete cascade |
| `institution_id` | `uuid` | FK `institutions(id)` if table is used |
| `display_name` | `text` | Required; length constrained |
| `full_name` | `text` | Required; 1–80 characters |
| `department`, `program` | `text` | Optional; shown only in the verified-student public profile projection |
| `academic_year` | `text` | Optional; flexible label for the campus's year system |
| `campus_info` | `text` | Optional; private to the student |
| `biography` | `text` | Optional; at most 500 characters |
| `avatar_path` | `text` | Optional path in the private `profile-photos` bucket |
| `verification_status` | enum/text | `pending`, `verified`, `rejected`, `suspended`; changed only by trusted verification/admin workflow |
| `verified_at` | `timestamptz` | Nullable; set only by trusted workflow |
| `role` | enum/text | `student`, `moderator`, `admin`; privileged roles assigned only by trusted administrator |
| `created_at` | `timestamptz` | Required |
| `updated_at` | `timestamptz` | Required |

Email remains in Supabase Auth and is not included in the public profile view. The `student_public_profiles` view exposes only verified students' name, department, program, academic year, biography, avatar path, completed-exchange score, completed transaction count, and rating summary; campus/hostel details, email, role, and verification state are excluded. A university email domain is not itself proof of enrollment.

### 3.3 `categories`

| Column | Type | Rules |
|---|---|---|
| `id` | `uuid` | PK |
| `name` | `text` | Required, unique within category scope |
| `slug` | `text` | Required, unique |
| `parent_id` | `uuid` | Nullable self-FK if nested taxonomy is approved |
| `is_active` | `boolean` | Required, default true |
| `sort_order` | `integer` | Required, default 0 |

Categories are database-managed and seeded with textbooks/academic books, calculators, electronics, laboratory equipment, components and circuit materials, stationery, hostel essentials, furniture, project materials, sports equipment, and other. Verified students can read active categories; only administrators may manage category rows.

### 3.4 `listings`

One listing represents one physical item in the recommended MVP. Quantity is deliberately omitted until partial fulfillment is required.

| Column | Type | Rules |
|---|---|---|
| `id` | `uuid` | PK |
| `owner_id` | `uuid` | Required FK `profiles(id)` |
| `category_id` | `uuid` | Required FK `categories(id)` |
| `title` | `text` | Required, length constrained |
| `description` | `text` | Required, length constrained |
| `mode` | enum/text | `sale`, `donation`, `lending`, `exchange` |
| `condition` | enum/text | `new`, `very_good`, `good`, `fair` |
| `status` | enum/text | `draft`, `active`, `reserved`, `paused`, `completed`, `archived`, `closed`, `removed` |
| `asking_price_minor` | `bigint` | Non-negative; required only for sale |
| `original_price_minor` | `bigint` | Optional non-negative estimated replacement value |
| `currency` | `text` | Nullable three-letter currency code; required with either stored price |
| `lending_terms` | `text` | Optional lending notes |
| `lending_duration` | `text` | Optional duration for lending listings |
| `exchange_terms` | `text` | Optional description of what the owner seeks |
| `meeting_location` | `text` | Optional public campus handover location |
| `availability_notes` | `text` | Optional availability details |
| `additional_details` | `text` | Optional specifications or included accessories |
| `creation_key` | `uuid` | Optional owner-scoped idempotency key for safe create retries |
| `search_document` | `tsvector` | Generated full-text document covering listing details |
| `created_at` | `timestamptz` | Required |
| `updated_at` | `timestamptz` | Required |
| `published_at` | `timestamptz` | Nullable |
| `closed_at` | `timestamptz` | Nullable |

Represent currency amounts as integer minor units to avoid floating-point rounding; currency scale/allowed currencies must be configured. Database checks should enforce mode-specific nullability once the product has approved fields. Do not put an assumed currency into the schema.

Full-text search uses a GIN index on the generated search document; catalogue queries use status/category/price indexes and deterministic timestamp/ID ordering. Keep user-private data off catalogue queries.

### 3.5 `listing_images`

| Column | Type | Rules |
|---|---|---|
| `id` | `uuid` | PK |
| `listing_id` | `uuid` | Required FK `listings(id)` on delete cascade |
| `storage_path` | `text` | Required, unique; path is not a public URL |
| `alt_text` | `text` | Required or explicitly marked decorative |
| `sort_order` | `integer` | Required, default 0 |
| `created_at` | `timestamptz` | Required |

Store object paths only. Storage policies must verify the listing owner; the bucket should not grant broad write access. Decide whether active images are public-readable or delivered with signed URLs. Ensure object cleanup when a row/listing is deleted.

### Implemented `wanted_requests` matching fields

The existing wanted-request record keeps `requester_id`, `category_id`, `title`, `details`, `mode`, and lifecycle status. The Want Board migration adds `preferred_condition`, `preferred_modes`, optional `max_budget_minor` and `currency`, optional `required_date` and `notes`, plus a generated `search_document` with a GIN index. Category/status and owner/status indexes keep browsing bounded. RLS exposes open requests to verified students and permits each student to edit, close, or delete only their own rows.

Matching candidates are retrieved through category and full-text indexes, then scored by a reusable client service. Database triggers create in-app notifications for potential matches when requests or listings change; they do not call an external AI service.

### 3.6 `requests`

The name “request” represents a student's offer/interest in one listing, including the sale, donation, lending, or exchange arrangement. It does not represent a payment.

| Column | Type | Rules |
|---|---|---|
| `id` | `uuid` | PK |
| `listing_id` | `uuid` | Required FK `listings(id)` |
| `requester_id` | `uuid` | Required FK `profiles(id)` |
| `status` | enum/text | `pending`, `accepted`, `declined`, `cancelled`, `expired`, `completed`, `reported` (confirm final state model) |
| `message` | `text` | Optional/required per policy; length constrained |
| `exchange_offer` | `text` | Nullable proposal for exchange; alternative is linked listing, pending decision |
| `created_at` | `timestamptz` | Required |
| `updated_at` | `timestamptz` | Required |
| `decided_at` | `timestamptz` | Nullable |
| `completed_at` | `timestamptz` | Nullable |

Constraints: requester differs from listing owner; accepted request requires listing still available at transition; only one accepted request per active single-unit listing. Implement the last invariant with an atomic transition (e.g. transaction/RPC and appropriate partial uniqueness/locking strategy), not a UI-only check. Decide whether a student may submit more than one pending request for the same listing and whether re-request is permitted after a decline/cancel.

If lending requires distinct return status/due date, add explicit fields/statuses only after that lifecycle is specified. Do not overload `completed` to mean both initial handoff and returned item.

### 3.7 `request_events`

Append-only transition history for accountability and support.

| Column | Type | Rules |
|---|---|---|
| `id` | `uuid` | PK |
| `request_id` | `uuid` | Required FK `requests(id)` |
| `actor_id` | `uuid` | Nullable FK `profiles(id)` for system-generated events |
| `event_type` | `text` | Constrained approved transition/event name |
| `from_status` | `text` | Nullable |
| `to_status` | `text` | Nullable |
| `created_at` | `timestamptz` | Required |

Clients cannot edit/delete history. Create events in the same transaction as the state transition. Avoid storing duplicated message bodies or sensitive contact details here.

### 3.8 `notifications`

| Column | Type | Rules |
|---|---|---|
| `id` | `uuid` | PK |
| `recipient_id` | `uuid` | Required FK `profiles(id)` |
| `type` | `text` | Constrained event type |
| `request_id` | `uuid` | Nullable FK `requests(id)` |
| `listing_id` | `uuid` | Nullable FK `listings(id)` |
| `created_at` | `timestamptz` | Required |
| `read_at` | `timestamptz` | Nullable |

Generate notifications from trusted state changes, not arbitrary client input. The recipient can mark their own notification read. Avoid arbitrary `href` values; construct safe destinations from linked records. Email-delivery state belongs in a separate outbox/delivery table only if email is approved.

### 3.9 `reports`

| Column | Type | Rules |
|---|---|---|
| `id` | `uuid` | PK |
| `reporter_id` | `uuid` | Required FK `profiles(id)` |
| `listing_id` | `uuid` | Nullable FK `listings(id)` |
| `reported_profile_id` | `uuid` | Nullable FK `profiles(id)` |
| `reason` | `text` | Required from approved reason set |
| `details` | `text` | Optional, length constrained |
| `status` | enum/text | `open`, `in_review`, `actioned`, `dismissed` |
| `created_at` | `timestamptz` | Required |
| `reviewed_at` | `timestamptz` | Nullable |
| `reviewed_by` | `uuid` | Nullable FK `profiles(id)` |

Require at least one reported target. Restrict read access to reporter's own report and authorized moderators/admins; reporters should not see internal moderation notes. If internal notes/actions are needed, model them separately with audit rules.

### 3.10 `moderation_actions` (recommended if moderators can act)

| Column | Type | Rules |
|---|---|---|
| `id` | `uuid` | PK |
| `moderator_id` | `uuid` | Required FK `profiles(id)` |
| `report_id` | `uuid` | Nullable FK `reports(id)` |
| `target_listing_id` | `uuid` | Nullable FK `listings(id)` |
| `target_profile_id` | `uuid` | Nullable FK `profiles(id)` |
| `action` | `text` | Constrained action code |
| `reason` | `text` | Required |
| `created_at` | `timestamptz` | Required |

Append-only for ordinary application users. Define how actions are reviewed/reversed and retained.

## 4. Row-level security policy matrix

This is the intended policy shape; exact SQL must be tested against the chosen visibility and verification policy.

| Resource | Anonymous | Verified student | Owner/request participant | Moderator/admin |
|---|---|---|---|---|
| Profiles | No access or minimal approved public fields | Read minimal display profile as needed; update own editable fields | Same | Read required for moderation only |
| Listings | No access by recommended baseline (visibility is TBD) | Read active listings; create/update own; cannot set owner/privileged status | Owner controls own listing | May restrict/remove under audit |
| Listing images | No access unless listing visibility allows | Read images for visible listing; upload/delete only for own listing | Same | Review as needed |
| Requests | No access | Create own request if eligible | Requester/owner can read; only authorized party can perform each transition | Access only where support/moderation needs it |
| Request events | No access | No general access | Participants read history for their request; no client writes | Audited support access |
| Notifications | No access | Read/update own read state | Recipient only | No broad access |
| Reports | No access | Create report; read own submission status | Not automatically disclosed to reported user | Review/manage |
| Moderation actions | No access | No access | No access | Authorized role only |

For every table, explicitly revoke broad/default privileges as appropriate, enable RLS, and create policies for each operation. Test both allowed and denied access. A user-supplied `role` or `verification_status` must never be trusted.

## 5. Important indexes and constraints

- `listings(category_id, status, created_at DESC)`, `listings(status, asking_price_minor)`, and `listings(owner_id, status)`.
- PostgreSQL GIN full-text index on generated listing title, description, and searchable details.
- `requests(listing_id, status)`, `requests(requester_id, created_at DESC)`.
- Partial unique constraint/index for accepted request per single-unit listing if compatible with the transition model.
- `notifications(recipient_id, created_at DESC)` and unread query support.
- `reports(status, created_at)` for moderation queue.
- Unique `listing_images.storage_path`, unique category slug, unique institution slug.
- Foreign keys with deliberate delete behavior. Prefer soft-close listings and retain transaction/report history; account deletion semantics must be aligned with legal/privacy policy.

## 6. Lifecycle and transaction implementation

Use a transaction or secured Postgres function for request acceptance, decline, cancellation, and completion:

1. Authenticate caller.
2. Load/lock request and listing as needed.
3. Verify caller role (owner/requester), eligibility, current state, and listing availability.
4. Enforce allowed transition and single reservation.
5. Update state and timestamps.
6. Insert `request_events` and recipient `notifications` atomically.
7. Return the committed state or a clear conflict/authorization error.

Do not expose a generic unrestricted update endpoint for `status`. The UI may show likely next actions, but the database remains authoritative.

## 7. Unresolved data decisions

Before creating production migrations, confirm: institution cardinality and verification evidence; profile/contact disclosure; mode-specific listing/request fields; currency; item quantity; duplicate request rules; cancellation/expiration rules; listing behavior with pending/accepted requests; lending return lifecycle; report policy; account deletion/anonymization and retention. Keep the initial schema minimal if one of these decisions is deferred.
