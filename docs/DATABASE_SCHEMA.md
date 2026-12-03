# ReUseU Database Schema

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
| `verification_status` | enum/text | `pending`, `verified`, `rejected`, `suspended`; changed only by trusted verification/admin workflow |
| `verified_at` | `timestamptz` | Nullable; set only by trusted workflow |
| `role` | enum/text | `student`, `moderator`, `admin`; privileged roles assigned only by trusted administrator |
| `created_at` | `timestamptz` | Required |
| `updated_at` | `timestamptz` | Required |

Email should normally remain in Supabase Auth and not be copied into a publicly readable profile. Add contact fields only after deciding what is collected, who can see them, and when they are revealed. A university email domain is not itself proof of enrollment.

### 3.3 `categories`

| Column | Type | Rules |
|---|---|---|
| `id` | `uuid` | PK |
| `name` | `text` | Required, unique within category scope |
| `slug` | `text` | Required, unique |
| `parent_id` | `uuid` | Nullable self-FK if nested taxonomy is approved |
| `is_active` | `boolean` | Required, default true |
| `sort_order` | `integer` | Required, default 0 |

Initial seeded categories should cover the stated areas: textbooks, calculators, electronics, laboratory equipment, stationery, hostel essentials, and project materials. Confirm whether categories are fixed or admin-managed before adding category-management UI.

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
| `condition` | enum/text | Proposed values `new`, `like_new`, `good`, `fair`, `for_parts`; confirm taxonomy |
| `status` | enum/text | `draft`, `active`, `paused`, `closed`, `removed` |
| `asking_price_minor` | `bigint` | Nullable; non-negative, required only for sale once currency is defined |
| `currency` | `text` | Nullable ISO currency code; required with sale price after currency policy is chosen |
| `lending_terms` | `text` | Nullable; required/structured fields need a lending policy |
| `exchange_terms` | `text` | Nullable; proposed text for what owner seeks; confirm whether linked listing is required |
| `created_at` | `timestamptz` | Required |
| `updated_at` | `timestamptz` | Required |
| `published_at` | `timestamptz` | Nullable |
| `closed_at` | `timestamptz` | Nullable |

Represent currency amounts as integer minor units to avoid floating-point rounding; currency scale/allowed currencies must be configured. Database checks should enforce mode-specific nullability once the product has approved fields. Do not put an assumed currency into the schema.

Full-text search index should cover title and description, with filters/indexes on active status, category, mode, owner, and publication timestamp. Keep user-private data off catalogue queries.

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

- `listings(status, published_at DESC)`, `listings(category_id, status)`, `listings(mode, status)`, `listings(owner_id, status)`.
- PostgreSQL full-text index on normalized `title` and `description`.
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
