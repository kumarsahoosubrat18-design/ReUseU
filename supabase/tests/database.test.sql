create extension if not exists pgtap with schema extensions;

begin;

select extensions.plan(79);

select extensions.ok(has_column('public', 'listings', 'original_price_minor'), 'listings store an optional replacement value');
select extensions.ok(has_column('public', 'listings', 'meeting_location'), 'listings store a public handover location');
select extensions.ok(has_column('public', 'listings', 'availability_notes'), 'listings store availability details');
select extensions.ok(has_column('public', 'listings', 'additional_details'), 'listings store optional item details');
select extensions.ok(has_column('public', 'listings', 'lending_duration'), 'lending listings store duration');
select extensions.ok(has_column('public', 'listings', 'creation_key'), 'listing creation supports idempotent retries');
select extensions.ok(has_column('public', 'listings', 'estimated_weight_kg'), 'listings can store an optional student-estimated weight');
select extensions.ok(has_column('public', 'listings', 'campaign_id'), 'items can be associated with an active campus campaign');
select extensions.ok(has_column('public', 'reuse_activity', 'participant_role'), 'reuse history distinguishes both transaction participants');
select extensions.ok(
  has_view('public', 'reuse_student_scores') and has_view('public', 'reuse_savings_history')
    and has_view('public', 'reuse_activity_history') and has_view('public', 'reuse_semester_summary')
    and has_view('public', 'semester_campaign_summary') and has_view('public', 'semester_campaign_leaderboard'),
  'score, savings, semester, and campaign analytics are database views'
);
select extensions.ok(
  not has_table_privilege('authenticated', 'public.reuse_activity', 'insert'),
  'students cannot directly insert score activity'
);
select extensions.ok(has_column('public', 'transaction_requests', 'expires_at'), 'pending requests have an expiry deadline');
select extensions.ok(has_column('public', 'transaction_requests', 'method'), 'requests retain their transaction method');
select extensions.ok(has_column('public', 'reports', 'review_id'), 'abusive reviews can be attached to moderation reports');
select extensions.ok(
  exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'transaction_requests_one_accepted_per_listing'),
  'at most one request can be accepted for a listing'
);
select extensions.ok(
  (select pg_get_constraintdef(oid) like '%rejected%' and pg_get_constraintdef(oid) like '%expired%'
   from pg_constraint where conrelid = 'public.transaction_requests'::regclass
     and conname = 'transaction_requests_status_check'),
  'request status supports rejected and expired terminal states'
);
select extensions.ok(
  (select pg_get_constraintdef(oid) like '%review_received%' and pg_get_constraintdef(oid) like '%campaign_update%'
   from pg_constraint where conrelid = 'public.notifications'::regclass
     and conname = 'notifications_event_type_check'),
  'notifications support reviews and campaign announcements'
);
select extensions.ok(has_column('public', 'listings', 'search_document'), 'listings have a full-text search document');
select extensions.ok(has_column('public', 'wanted_requests', 'preferred_condition'), 'wanted requests store condition preferences');
select extensions.ok(has_column('public', 'wanted_requests', 'preferred_modes'), 'wanted requests store transaction-method preferences');
select extensions.ok(has_column('public', 'wanted_requests', 'max_budget_minor'), 'wanted requests store a maximum budget in minor currency units');
select extensions.ok(has_column('public', 'wanted_requests', 'required_date'), 'wanted requests store an optional required date');
select extensions.ok(has_column('public', 'wanted_requests', 'notes'), 'wanted requests store additional notes');
select extensions.ok(has_column('public', 'wanted_requests', 'search_document'), 'wanted requests have an indexed full-text document');
select extensions.ok(
  exists (
    select 1 from pg_indexes
    where schemaname = 'public' and indexname = 'wanted_requests_search_document_idx'
  ),
  'wanted request text matching uses a GIN index'
);
select extensions.ok(
  public.wanted_matching_terms('engineering mathematics') @@ to_tsquery('simple', 'engineering')
    and public.wanted_matching_terms('engineering mathematics') @@ to_tsquery('simple', 'mathematics'),
  'keyword candidate search retains multiple terms as alternatives'
);
select extensions.is(
  (select count(*) from public.categories),
  11::bigint,
  'the seeded categories cover the requested marketplace types'
);

select extensions.ok(
  (
    select count(*) = 14
    from pg_class
    where relnamespace = 'public'::regnamespace
      and relkind = 'r'
      and relrowsecurity
  ),
  'all application tables have row-level security enabled'
);
select extensions.ok(
  not has_table_privilege('anon', 'public.profiles', 'select'),
  'anonymous users cannot read profiles'
);
select extensions.ok(
  not has_column_privilege('authenticated', 'public.profiles', 'role', 'update'),
  'students cannot update their profile role'
);
select extensions.ok(
  not has_column_privilege('authenticated', 'public.profiles', 'verification_status', 'update'),
  'students cannot update their verification status'
);
select extensions.ok(
  has_column('public', 'profiles', 'full_name'),
  'student profiles store a full name'
);
select extensions.ok(
  has_column('public', 'profiles', 'biography'),
  'student profiles store an editable biography'
);
select extensions.ok(
  not has_column('public', 'student_public_profiles', 'campus_info'),
  'the public student profile does not expose campus or hostel information'
);

insert into public.allowed_university_domains (domain)
values ('test.reuseu.example')
on conflict (domain) do nothing;

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  (
    '00000000-0000-4000-8000-000000000001',
    'authenticated', 'authenticated', 'one@test.reuseu.example', '',
    now(), '{"provider":"email","providers":["email"]}',
    '{"display_name":"Student One","full_name":"Student One","department":"Engineering","program":"Computer Science","academic_year":"3rd year","campus_info":"Private Hostel","role":"admin","verification_status":"verified"}',
    now(), now()
  ),
  (
    '00000000-0000-4000-8000-000000000002',
    'authenticated', 'authenticated', 'two@test.reuseu.example', '',
    now(), '{"provider":"email","providers":["email"]}',
    '{"display_name":"Student Two","full_name":"Student Two","department":"Design","program":"Industrial Design","academic_year":"2nd year"}',
    now(), now()
  ),
  (
    '00000000-0000-4000-8000-000000000003',
    'authenticated', 'authenticated', 'three@test.reuseu.example', '',
    null, '{"provider":"email","providers":["email"]}',
    '{"display_name":"Student Three","full_name":"Student Three","department":"Science","program":"Physics","academic_year":"1st year"}',
    now(), now()
  );

insert into public.semester_campaigns (
  id, title, description, starts_at, ends_at, status, created_by
)
values (
  '00000000-0000-4000-8000-000000000041',
  'Policy test Semester Switch',
  'Synthetic campaign used only by database tests.',
  now() - interval '1 day',
  now() + interval '1 day',
  'active',
  '00000000-0000-4000-8000-000000000001'
);

insert into public.listings (
  id, owner_id, category_id, title, description, mode, condition, status,
  asking_price_minor, currency, original_price_minor, estimated_weight_kg, campaign_id
)
values (
  '00000000-0000-4000-8000-000000000011',
  '00000000-0000-4000-8000-000000000001',
  (select id from public.categories where slug = 'textbooks'),
  'Test textbook', 'Synthetic policy-test listing.', 'sale', 'good', 'active', 100, 'USD', 500, 1.250,
  '00000000-0000-4000-8000-000000000041'
);

insert into public.listings (
  id, owner_id, category_id, title, description, mode, condition, status,
  original_price_minor, currency, meeting_location, availability_notes,
  additional_details, creation_key
)
values (
  '00000000-0000-4000-8000-000000000012',
  '00000000-0000-4000-8000-000000000001',
  (select id from public.categories where slug = 'components-circuit-materials'),
  'Circuit soldering kit', 'Working kit with a soldering iron and spare tips.',
  'donation', 'good', 'active', 2500, 'INR', 'Main library entrance',
  'Available after 3 PM', 'Includes two spare tips.',
  '00000000-0000-4000-8000-000000000099'
);

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);

select extensions.is(
  (select role from public.profiles where id = auth.uid()),
  'student',
  'untrusted auth metadata cannot grant administrator role'
);
select extensions.is(
  (select full_name from public.profiles where id = auth.uid()),
  'Student One',
  'profile details are copied from registration metadata by the trusted trigger'
);
select extensions.is(
  (select count(*) from public.student_public_profiles where id = '00000000-0000-4000-8000-000000000002'),
  1::bigint,
  'verified students can read another verified student public profile'
);
select extensions.is(
  (
    with changed as (
      update public.profiles set full_name = 'Updated Student Name'
      where id = auth.uid()
      returning full_name
    )
    select count(*) from changed where full_name = 'Updated Student Name'
  ),
  1::bigint,
  'students can update their own editable profile fields'
);
select extensions.ok(
  public.is_verified_student(),
  'confirmed allowlisted email receives verified profile status'
);
select extensions.ok(
  exists (
    select 1 from public.listings
    where id = '00000000-0000-4000-8000-000000000012'
      and meeting_location = 'Main library entrance'
      and original_price_minor = 2500
      and availability_notes = 'Available after 3 PM'
      and additional_details = 'Includes two spare tips.'
      and creation_key = '00000000-0000-4000-8000-000000000099'
  ),
  'a verified owner can publish a complete listing with optional item metadata'
);
select extensions.ok(
  exists (
    select 1 from public.listings
    where id = '00000000-0000-4000-8000-000000000012'
      and search_document @@ websearch_to_tsquery('simple', 'circuit kit')
  ),
  'full-text search indexes listing titles and descriptions'
);
select extensions.is(
  (select score from public.reuse_student_scores where profile_id = auth.uid()),
  0,
  'creating a listing awards no ReUse points'
);
select extensions.is(
  (select count(*) from public.profiles),
  1::bigint,
  'a student can see only their own profile'
);
select extensions.is(
  (select count(*) from public.profiles where id = '00000000-0000-4000-8000-000000000002'),
  0::bigint,
  'a student cannot read another student profile'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);
select extensions.ok(
  public.is_verified_student(),
  'another confirmed allowlisted student is verified'
);
select extensions.is(
  (select count(*) from public.listings where id = '00000000-0000-4000-8000-000000000012'),
  1::bigint,
  'verified students can browse active listings'
);
insert into public.saved_listings (profile_id, listing_id)
values (auth.uid(), '00000000-0000-4000-8000-000000000012');
select extensions.is(
  (select count(*) from public.saved_listings where listing_id = '00000000-0000-4000-8000-000000000012'),
  1::bigint,
  'verified students can save available listings'
);
select extensions.is(
  (
    with attempted as (
      update public.listings
      set title = 'Unauthorized edit'
      where id = '00000000-0000-4000-8000-000000000011'
      returning 1
    )
    select count(*) from attempted
  ),
  0::bigint,
  'a verified student cannot modify another student listing'
);
insert into public.wanted_requests (
  id, requester_id, category_id, title, details, mode, preferred_condition,
  preferred_modes, max_budget_minor, currency, required_date, notes
)
values (
  '00000000-0000-4000-8000-000000000021',
  auth.uid(),
  (select id from public.categories where slug = 'textbooks'),
  'Engineering mathematics textbook',
  'Looking for an engineering mathematics book for this semester.',
  'any',
  'good',
  array['sale', 'donation']::text[],
  2500,
  'USD',
  current_date + 14,
  'A previous edition is fine.'
);
select extensions.is(
  (select count(*) from public.wanted_requests where id = '00000000-0000-4000-8000-000000000021'),
  1::bigint,
  'a verified student can publish a complete wanted request'
);
select extensions.is(
  (
    with changed as (
      update public.wanted_requests set title = 'Updated engineering mathematics textbook'
      where id = '00000000-0000-4000-8000-000000000021'
      returning title
    )
    select count(*) from changed where title = 'Updated engineering mathematics textbook'
  ),
  1::bigint,
  'a student can edit their own wanted request'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);
insert into public.reports (reporter_id, review_id, reason, details)
select auth.uid(), review.id, 'abusive_review', 'This review includes inappropriate personal information.'
from public.reviews as review
where review.transaction_request_id = '00000000-0000-4000-8000-000000000031';
select extensions.is(
  (
    select count(*) from public.reports
    where reporter_id = auth.uid()
      and reason = 'abusive_review'
      and review_id = (select id from public.reviews where transaction_request_id = '00000000-0000-4000-8000-000000000031')
  ),
  1::bigint,
  'the student targeted by a review can submit it to moderation'
);
select extensions.is(
  (
    select count(*) from public.notifications
    where recipient_id = auth.uid()
      and event_type = 'wanted_request_match'
      and listing_id = '00000000-0000-4000-8000-000000000011'
  ),
  1::bigint,
  'matching wanted requests notify the listing owner'
);
update public.listings
set title = 'Engineering mathematics textbook',
    description = 'A used engineering mathematics book for this semester.'
where id = '00000000-0000-4000-8000-000000000011';

select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);
select extensions.is(
  (
    select count(*) from public.notifications
    where recipient_id = auth.uid()
      and event_type = 'wanted_listing_match'
      and listing_id = '00000000-0000-4000-8000-000000000011'
  ),
  1::bigint,
  'newly matching listings notify the wanted-request owner'
);
select extensions.is(
  (
    with closed as (
      update public.wanted_requests set status = 'closed'
      where id = '00000000-0000-4000-8000-000000000021'
      returning status
    )
    select count(*) from closed where status = 'closed'
  ),
  1::bigint,
  'a student can close their own wanted request'
);
select extensions.is(
  (
    with removed as (
      delete from public.wanted_requests
      where id = '00000000-0000-4000-8000-000000000021'
      returning id
    )
    select count(*) from removed
  ),
  1::bigint,
  'a student can delete their own wanted request'
);

insert into public.transaction_requests (id, listing_id, requester_id, message)
values (
  '00000000-0000-4000-8000-000000000031',
  '00000000-0000-4000-8000-000000000011',
  auth.uid(),
  'Could we arrange a campus handoff?'
);
select extensions.is(
  (select status || ':' || method from public.transaction_requests where id = '00000000-0000-4000-8000-000000000031'),
  'pending:purchase',
  'a verified student can create a purchase request with a listing-derived method'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);
select extensions.is(
  public.respond_to_transaction_request('00000000-0000-4000-8000-000000000031', 'accepted'),
  'accepted',
  'the listing owner can accept a pending request'
);
select extensions.ok(
  (select status = 'accepted' from public.transaction_requests where id = '00000000-0000-4000-8000-000000000031')
    and (select status = 'reserved' from public.listings where id = '00000000-0000-4000-8000-000000000011'),
  'acceptance atomically reserves its listing'
);
select extensions.is(
  public.complete_transaction_request('00000000-0000-4000-8000-000000000031'),
  'awaiting_other_participant',
  'the first participant confirmation does not complete a handoff'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);
select extensions.is(
  public.complete_transaction_request('00000000-0000-4000-8000-000000000031'),
  'completed',
  'both participants must confirm before a handoff is complete'
);
select extensions.is(
  (select score from public.reuse_student_scores where profile_id = auth.uid()),
  15,
  'a campaign handoff earns base and campaign participation points'
);
select extensions.is(
  (select estimated_savings_minor from public.reuse_savings_history
   where transaction_request_id = '00000000-0000-4000-8000-000000000031'),
  400::bigint,
  'sale savings use stated replacement value minus the asking price'
);
select extensions.is(
  (select count(*) from public.reuse_activity
   where transaction_request_id = '00000000-0000-4000-8000-000000000031'
     and profile_id = auth.uid()
     and participant_role = 'requester'),
  1::bigint,
  'a completed handoff records the requester role for the verified participant'
);
select extensions.is(
  (select items_shared from public.semester_campaign_summary
   where campaign_id = '00000000-0000-4000-8000-000000000041'),
  1,
  'campaign item totals count completed handoffs, not listings'
);
select extensions.is(
  (select participating_students from public.semester_campaign_summary
   where campaign_id = '00000000-0000-4000-8000-000000000041'),
  2,
  'campaign participation counts both verified transaction participants'
);
select extensions.is(
  (select points from public.semester_campaign_leaderboard
   where campaign_id = '00000000-0000-4000-8000-000000000041'
     and profile_id = auth.uid()),
  15,
  'the campaign leaderboard uses completed campaign activity'
);
select extensions.is(
  (select count(*) from public.semester_campaign_items
   where campaign_id = '00000000-0000-4000-8000-000000000041'
     and listing_id = '00000000-0000-4000-8000-000000000011'),
  1::bigint,
  'campaign item highlights include only a completed listing'
);
insert into public.reviews (transaction_request_id, reviewer_id, reviewee_id, rating, comment)
values (
  '00000000-0000-4000-8000-000000000031',
  auth.uid(),
  '00000000-0000-4000-8000-000000000001',
  5,
  'Clear communication and an easy handoff.'
);
select extensions.is(
  (select average_rating from public.student_public_profiles where id = '00000000-0000-4000-8000-000000000001'),
  5.00::numeric,
  'a completed participant review contributes to the public average'
);
select extensions.throws_ok(
  $$
    insert into public.reviews (transaction_request_id, reviewer_id, reviewee_id, rating, comment)
    values (
      '00000000-0000-4000-8000-000000000031',
      auth.uid(),
      '00000000-0000-4000-8000-000000000001',
      4,
      'A second review.'
    )
  $$,
  '23505',
  'duplicate key value violates unique constraint "reviews_one_per_participant"',
  'a participant cannot submit a duplicate review'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}',
  true
);
select extensions.is(
  (
    select count(*) from public.notifications
    where recipient_id = auth.uid()
      and event_type = 'review_received'
      and transaction_request_id = '00000000-0000-4000-8000-000000000031'
  ),
  1::bigint,
  'a new review creates a persistent notification for its recipient'
);
select extensions.is(
  (
    with archived as (
      update public.listings set status = 'archived'
      where id = '00000000-0000-4000-8000-000000000012'
      returning status
    )
    select count(*) from archived where status = 'archived'
  ),
  1::bigint,
  'an owner can archive an available listing without deleting its record'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}',
  true
);
select extensions.ok(
  not public.is_verified_student(),
  'unconfirmed university email is not verified'
);
select extensions.is(
  (select count(*) from public.categories),
  0::bigint,
  'unverified users cannot browse marketplace categories'
);
select extensions.is(
  (select count(*) from public.student_public_profiles),
  0::bigint,
  'unverified users cannot read public student profiles'
);

select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}',
  true
);
select extensions.is(
  (select count(*) from public.saved_listings where listing_id = '00000000-0000-4000-8000-000000000012'),
  0::bigint,
  'archiving a listing removes stale saved-item references'
);
select extensions.is(
  (select count(*) from public.listings where id = '00000000-0000-4000-8000-000000000012'),
  0::bigint,
  'archived listings are hidden from other students'
);

reset role;
select extensions.throws_ok(
  $$
    insert into auth.users (
      id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at
    ) values (
      '00000000-0000-4000-8000-000000000004',
      'authenticated', 'authenticated', 'not-a-student@example.invalid', '',
      '{"provider":"email","providers":["email"]}', '{"full_name":"Not a Student"}',
      now(), now()
    )
  $$,
  '23514',
  'Registration is limited to an approved university email domain.',
  'the server rejects registration outside approved university domains'
);
select extensions.throws_ok(
  $$
    insert into auth.users (
      id, aud, role, email, encrypted_password, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at
    ) values (
      '00000000-0000-4000-8000-000000000005',
      'authenticated', 'authenticated', 'incomplete@test.reuseu.example', '',
      '{"provider":"email","providers":["email"]}', '{"display_name":"Incomplete"}',
      now(), now()
    )
  $$,
  '23514',
  'Full name, department, program, and academic year are required for student registration.',
  'the trusted profile trigger requires registration fields'
);
select extensions.ok(
  exists (
    select 1 from pg_trigger
    where tgrelid = 'auth.users'::regclass
      and tgname = 'auth_users_require_allowed_domain'
      and not tgisinternal
  ),
  'email domains are checked by a trusted auth.users trigger'
);

select * from extensions.finish();
rollback;
