# ReUseU Product Specification

## 1. Product summary

**ReUseU — A Student-Powered Circular Economy Platform** connects students at a university who have usable resources with students who need them. The supported resource categories include textbooks, calculators, electronics, laboratory equipment, stationery, hostel essentials, and project materials. A student can offer an item for sale, donation, lending, or exchange.

The product should help students discover relevant items and coordinate a request with the owner. It is not, by definition, a payment processor, shipping service, or university inventory system. Those capabilities require separate product decisions.

## 2. Goals and non-goals

### Goals

- Make it straightforward for an eligible student to publish and manage an item listing.
- Let students find listings by useful attributes and see availability before contacting an owner.
- Support the four stated exchange modes: sale, donation, lending, and exchange.
- Give listing owners control over requests and provide both sides with an understandable request/transaction status.
- Limit access to the university community, using a verification method that the university/product owner approves.
- Make the service safe, accessible, usable on mobile, and maintainable by a small team.

### Non-goals for the initial release

- Processing or escrow of money; setting prices is not the same as collecting payment.
- Shipping, delivery logistics, dispute adjudication, or guarantees about item condition.
- Public, cross-university discovery.
- Social feeds, points/rewards, sustainability impact claims, or gamification.
- Native mobile applications.
- Automated university roster/learning-management-system integration.

These are not excluded forever; they are outside the currently defined product and should not be implemented without approval.

## 3. Users and permissions

| Role | Capabilities |
|---|---|
| Visitor | View public product information and sign in/register. Whether visitors may view listings is a product decision; recommended baseline is listings require a verified account. |
| Verified student | Browse/search listings, view listing details, create and manage own listings, request another student's listing, manage requests involving their listings, and report a concern. |
| Administrator/moderator | Review reports, remove or restrict content/accounts, and inspect operational metrics. Exact staffing, moderation policy, and admin permissions must be decided before exposing an admin interface. |

An account is not eligible merely because it has an email address. “University-exclusive” requires an agreed verification policy. An institution domain allowlist is a possible first implementation, but it does not prove current enrollment and may exclude students without a matching address. Do not treat it as an approved requirement until confirmed.

## 4. Core user journeys

### 4.1 Join and verify

1. Student starts registration or signs in using the approved authentication method.
2. Student verifies identity/eligibility according to the institution's approved policy.
3. Student supplies the minimum profile details required for display and coordination.
4. System grants student-only access after verification; unverified accounts cannot create requests or listings.
5. Student can sign out, recover access, and request account deletion.

**Unresolved:** permitted identity providers, proof of enrollment, university affiliation changes, account deletion/retention policy, and whether a student may belong to multiple campuses.

### 4.2 Discover an item

1. Student opens the listing catalogue.
2. Student searches text and optionally filters by category, exchange mode, condition, price range where applicable, and availability.
3. Student opens a result and reviews photos, description, owner, mode-specific terms, condition, and availability.
4. Student can request the item if eligible and available, or save/share only if those features are separately approved.

Search must not disclose private contact details. Search results should be paginated and deterministically ordered.

### 4.3 Create and manage a listing

1. Student selects one of the four exchange modes and a category.
2. Student enters title, description, item condition, and mode-specific details.
3. Student optionally attaches images within configured file type/size limits.
4. Student previews and publishes the listing.
5. Owner can edit, pause, mark unavailable, or close their own listing.
6. Listing state changes are reflected in search and any open request according to the transaction rules.

Required mode-specific fields are intentionally not fully specified yet:

- **Sale:** asking price and currency; payment and handoff happen outside the platform unless later approved.
- **Donation:** no price; recipient selection and any pickup terms need policy.
- **Lending:** loan duration/return date and deposit rules (if any) need policy. The MVP recommendation is no platform-collected deposit.
- **Exchange:** what the requester offers in return needs to be represented, either as text or a linked listing. Choose one before implementation.

### 4.4 Request and coordinate

1. Student submits a request with a short message and any mode-specific proposal.
2. Owner receives an in-app notification and can accept, decline, or let the request expire/cancel it.
3. The requester can cancel while the request is pending.
4. On acceptance, the listing is reserved to prevent conflicting accepted requests.
5. Both parties coordinate the handoff using only the communication channel approved for the MVP.
6. Both parties can mark the handoff complete. For lending, completion of the initial handoff is distinct from return; the return flow needs confirmation.
7. Once complete (and, for lending, after any agreed return confirmation), the listing/request reaches a terminal state. Parties can report a problem.

The recommended baseline is an in-platform request record and status history, without direct messaging. If users need to coordinate, the product owner must choose between an approved contact field revealed after acceptance, a messaging feature, or an external coordination instruction. Do not expose email/phone by default.

## 5. Scope by release

### Essential MVP

- Responsive university-branded application shell and accessible navigation.
- Approved university eligibility verification and student profile.
- Listing create/read/update/close, with category, mode, condition, description, availability, and images.
- Catalogue search, filters, sorting, pagination, listing details, and empty/error/loading states.
- Request submission and owner decision workflow with conflict prevention.
- Requester cancellation and owner/listing state management.
- In-app notification records for key request state changes; delivery channel (email/push) remains a separate decision.
- Basic user reporting and an administrative way to review reports; exact moderation policy must be agreed.
- Basic account settings, sign-out, and account deletion request.
- Server-enforced access controls, audit-relevant status timestamps, and operational error logging.

### Secondary (after MVP validation)

- Lending return/overdue workflow and reminders.
- Direct messaging, if approved with moderation and retention rules.
- Saved searches/favorites and email notifications.
- More advanced search (typo tolerance, ranking, location/availability facets).
- Admin dashboard for category management and richer moderation workflows.
- Aggregated, privacy-conscious usage analytics.

### Future enhancements (not committed)

- Payments, refunds, escrow, deposits, or payment-provider integration.
- Multi-campus federation and broader university partnerships.
- Delivery/pickup coordination, calendar scheduling, or campus map integration.
- Verified sustainability impact reporting.
- Native apps, recommendations, reputation/reviews, rewards, or external integrations.

## 6. Status and business rules

### Listing lifecycle (proposed)

`draft -> active -> paused -> active` and `active|paused -> closed`; an administrator may additionally remove a listing. Only its owner or an authorized moderator can change it. Requests are accepted only for active listings.

### Request lifecycle (proposed)

`pending -> accepted | declined | cancelled | expired`; an accepted request may progress to `completed` or `disputed/reported`. Exact dispute handling and whether a report changes transaction status require policy. Only the requester cancels a pending request; only the owner decides pending requests. Either party may submit a concern.

### Invariants

- A student cannot request their own listing.
- A request must refer to an active listing and a verified requester.
- No more than one accepted request may reserve a single-unit listing at a time.
- State transitions must be authorized and validated on the server/database, not only in the UI.
- A listing becoming unavailable must prevent new requests; handling existing pending requests must be explicitly defined.
- Sale price is an asking price only unless payment processing is separately implemented.

Quantity and partial fulfillment are not defined. Recommended MVP scope: one listing represents one item/unit; multiple units require separate listings. Confirm before schema/application work.

## 7. Pages, components, dashboards, and interactions

### Public/authentication

- Landing page: purpose, supported modes, sign-in/register entry point, eligibility explanation.
- Sign-up/sign-in and email/identity verification screens, access-denied/unverified guidance, recovery flow.
- Terms/privacy links (legal text supplied by the organization; do not invent it).

### Student experience

- Marketplace: search field, filters, sort, paginated result grid/list, no-results and failure states.
- Listing detail: image gallery, item/mode/condition/terms, owner display name, availability, request action.
- Create/edit listing flow: mode/category selection, validated form, image upload/removal, preview, publish/save draft if drafts are approved.
- My listings: status tabs/actions for edit, pause/resume, close.
- Request form: message/proposal fields, submission confirmation, validation.
- My requests: requests made and received, status, decision/cancel actions, accepted-handoff next steps.
- Request detail: item and participants, status/timestamps, allowed transition actions, report option.
- Notifications: unread indicator, list, read/unread state, destination links.
- Profile/settings: display profile, account status, sign-out, deletion request.

### Moderator/administrator (MVP minimum)

- Restricted report queue with report reason, referenced content/account, status, review action, and audit trail.
- Restricted actions (for example hide listing) must be role-gated and logged. Admin features must not rely on obscurity in the frontend.

### Shared UI components

- App header/navigation, responsive page container, form controls, accessible dialog, toast/inline error, loading skeleton, empty state, pagination, listing card, status badge, image uploader, confirmation dialog.
- Form validation and accessible labels/focus handling; keyboard-operable controls and meaningful image alternatives.

## 8. Success measures

Instrument only metrics needed to validate the product. Initial candidates:

- Eligible-account verification completion rate.
- Listing publication completion and time-to-publish.
- Search-to-listing-detail and detail-to-request conversion.
- Request acceptance and completion rates, segmented by exchange mode.
- Time to first response and rate of stale/expired requests.
- Report volume and moderation response time.

Define event names, retention, consent, and targets with the product owner before analytics implementation. Do not collect message content or unnecessary personal data for analytics.

## 9. Product decisions required before implementation

1. Which universities/campuses are supported, and what is authoritative student verification?
2. Are listings visible to visitors, verified students only, or all signed-in users?
3. Which profile/contact fields are required, and what is shown publicly?
4. What are the exact required fields for each exchange mode? How is exchange value described?
5. Is one listing exactly one unit? How are pending requests handled when an item is paused/closed?
6. How do users coordinate handoff: no contact, reveal a contact after acceptance, or in-platform messaging?
7. What are the accepted request, cancellation, expiration, completion, lending-return, and dispute rules?
8. Does the MVP send email notifications, or are in-app notifications sufficient?
9. Which moderation roles/actions and content/report policies apply?
10. Which regions, currencies, privacy/retention obligations, and accessibility target apply?

Where a recommendation is presented in this spec, it is a proposal for confirmation, not a silently assumed feature.
