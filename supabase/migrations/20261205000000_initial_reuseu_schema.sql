create table public.allowed_university_domains (
  domain text primary key,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  constraint allowed_university_domains_normalized
    check (
      domain = lower(domain)
      and domain !~ '[^a-z0-9.-]'
      and domain ~ '^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$'
    )
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60),
  verification_status text not null default 'pending'
    check (verification_status in ('pending', 'verified', 'rejected', 'suspended')),
  verified_at timestamptz,
  role text not null default 'student'
    check (role in ('student', 'moderator', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_verified_timestamp
    check ((verification_status = 'verified') = (verified_at is not null))
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  is_active boolean not null default true,
  sort_order integer not null default 0
);

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete restrict,
  category_id uuid not null references public.categories(id) on delete restrict,
  title text not null check (char_length(title) between 1 and 90),
  description text not null check (char_length(description) between 1 and 1200),
  mode text not null check (mode in ('sale', 'donation', 'lending', 'exchange')),
  condition text not null check (condition in ('new', 'very_good', 'good', 'fair')),
  status text not null default 'draft'
    check (status in ('draft', 'active', 'reserved', 'paused', 'closed', 'removed')),
  asking_price_minor bigint,
  currency text,
  lending_terms text check (lending_terms is null or char_length(lending_terms) <= 1200),
  exchange_terms text check (exchange_terms is null or char_length(exchange_terms) <= 1200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  closed_at timestamptz,
  constraint listings_price_by_mode check (
    (mode = 'sale' and asking_price_minor is not null and asking_price_minor >= 0
      and currency is not null and currency ~ '^[A-Z]{3}$')
    or (mode <> 'sale' and asking_price_minor is null and currency is null)
  )
);

create table public.listing_images (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  storage_path text not null unique,
  alt_text text not null check (char_length(alt_text) between 1 and 240),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  constraint listing_images_path_shape
    check (storage_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[a-zA-Z0-9-]+\.(jpg|png|webp)$')
);

create table public.wanted_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete restrict,
  category_id uuid not null references public.categories(id) on delete restrict,
  title text not null check (char_length(title) between 1 and 90),
  details text not null check (char_length(details) between 1 and 900),
  mode text not null default 'any'
    check (mode in ('any', 'sale', 'donation', 'lending', 'exchange')),
  status text not null default 'open' check (status in ('open', 'fulfilled', 'closed')),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.transaction_requests (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete restrict,
  requester_id uuid not null references public.profiles(id) on delete restrict,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'cancelled', 'completed')),
  message text check (message is null or char_length(message) <= 1000),
  exchange_offer text check (exchange_offer is null or char_length(exchange_offer) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  decided_at timestamptz,
  completed_at timestamptz,
  requester_completed_at timestamptz,
  owner_completed_at timestamptz,
  constraint transaction_requests_completion_state check (
    (status = 'completed' and completed_at is not null
      and requester_completed_at is not null and owner_completed_at is not null)
    or (status <> 'completed' and completed_at is null)
  )
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  transaction_request_id uuid not null
    references public.transaction_requests(id) on delete restrict,
  reviewer_id uuid not null references public.profiles(id) on delete restrict,
  reviewee_id uuid not null references public.profiles(id) on delete restrict,
  rating smallint not null check (rating between 1 and 5),
  comment text check (comment is null or char_length(comment) <= 1000),
  created_at timestamptz not null default now(),
  constraint reviews_distinct_participants check (reviewer_id <> reviewee_id),
  constraint reviews_one_per_participant unique (transaction_request_id, reviewer_id)
);

create table public.saved_listings (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (profile_id, listing_id)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  event_type text not null check (
    event_type in ('transaction_requested', 'transaction_accepted', 'transaction_declined',
      'transaction_cancelled', 'transaction_completed', 'campaign_update')
  ),
  listing_id uuid references public.listings(id) on delete set null,
  transaction_request_id uuid references public.transaction_requests(id) on delete set null,
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete restrict,
  listing_id uuid references public.listings(id) on delete set null,
  reported_profile_id uuid references public.profiles(id) on delete set null,
  reason text not null check (
    reason in ('unsafe_item', 'misleading_listing', 'harassment', 'spam', 'other')
  ),
  details text check (details is null or char_length(details) <= 2000),
  status text not null default 'open'
    check (status in ('open', 'in_review', 'actioned', 'dismissed')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reports_single_target check (
    (listing_id is not null)::integer + (reported_profile_id is not null)::integer = 1
  )
);

create table public.reuse_activity (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete restrict,
  transaction_request_id uuid not null
    references public.transaction_requests(id) on delete restrict,
  activity_type text not null
    check (activity_type in ('sale_completed', 'donation_completed', 'lending_handoff_completed', 'exchange_completed')),
  created_at timestamptz not null default now(),
  unique (profile_id, transaction_request_id)
);

create table public.semester_campaigns (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  description text not null check (char_length(description) between 1 and 3000),
  location text check (location is null or char_length(location) <= 240),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'draft'
    check (status in ('draft', 'active', 'completed', 'cancelled')),
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint semester_campaigns_valid_dates check (ends_at > starts_at)
);

create table public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  moderator_id uuid not null references public.profiles(id) on delete restrict,
  report_id uuid references public.reports(id) on delete set null,
  target_listing_id uuid references public.listings(id) on delete set null,
  target_profile_id uuid references public.profiles(id) on delete set null,
  action text not null check (action in (
    'listing_removed', 'listing_restored', 'report_review_started',
    'report_resolved', 'report_dismissed'
  )),
  reason text not null check (char_length(reason) between 1 and 1000),
  created_at timestamptz not null default now(),
  constraint moderation_actions_target check (
    report_id is not null or target_listing_id is not null or target_profile_id is not null
  )
);

create index listings_catalogue_idx on public.listings (status, published_at desc);
create index listings_category_idx on public.listings (category_id, status);
create index listings_mode_idx on public.listings (mode, status);
create index listings_owner_idx on public.listings (owner_id, status);
create index listings_search_idx on public.listings
  using gin (to_tsvector('english', coalesce(title, '') || ' ' || coalesce(description, '')));
create index listing_images_listing_order_idx on public.listing_images (listing_id, sort_order);
create index wanted_requests_open_idx on public.wanted_requests (status, created_at desc);
create index wanted_requests_owner_idx on public.wanted_requests (requester_id, status, created_at desc);
create index transaction_requests_listing_status_idx on public.transaction_requests (listing_id, status);
create index transaction_requests_requester_idx on public.transaction_requests (requester_id, created_at desc);
create unique index transaction_requests_one_reservation_idx
  on public.transaction_requests (listing_id) where status = 'accepted';
create index notifications_recipient_idx on public.notifications (recipient_id, created_at desc);
create index notifications_unread_idx on public.notifications (recipient_id, created_at desc) where read_at is null;
create index reports_queue_idx on public.reports (status, created_at);
create index reuse_activity_profile_idx on public.reuse_activity (profile_id, created_at desc);
create index semester_campaigns_schedule_idx on public.semester_campaigns (status, starts_at, ends_at);

insert into public.categories (name, slug, sort_order) values
  ('Textbooks', 'textbooks', 10),
  ('Calculators', 'calculators', 20),
  ('Electronics', 'electronics', 30),
  ('Laboratory equipment', 'laboratory-equipment', 40),
  ('Stationery', 'stationery', 50),
  ('Hostel essentials', 'hostel-essentials', 60),
  ('Project materials', 'project-materials', 70)
on conflict (slug) do nothing;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_touch_updated_at before update on public.profiles
  for each row execute function public.touch_updated_at();
create trigger listings_touch_updated_at before update on public.listings
  for each row execute function public.touch_updated_at();
create trigger wanted_requests_touch_updated_at before update on public.wanted_requests
  for each row execute function public.touch_updated_at();
create trigger transaction_requests_touch_updated_at before update on public.transaction_requests
  for each row execute function public.touch_updated_at();
create trigger reports_touch_updated_at before update on public.reports
  for each row execute function public.touch_updated_at();
create trigger semester_campaigns_touch_updated_at before update on public.semester_campaigns
  for each row execute function public.touch_updated_at();

create or replace function public.enforce_allowed_email_domain()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  email_domain text := lower(split_part(coalesce(new.email, ''), '@', 2));
begin
  if position('@' in coalesce(new.email, '')) = 0
    or not exists (
      select 1 from public.allowed_university_domains as allowed
      where allowed.domain = email_domain
    )
  then
    raise exception using
      errcode = '23514',
      message = 'Registration is limited to an approved university email domain.';
  end if;
  return new;
end;
$$;

create trigger auth_users_require_allowed_domain
  before insert or update of email on auth.users
  for each row execute function public.enforce_allowed_email_domain();

create or replace function public.sync_profile_from_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  email_domain text := lower(split_part(coalesce(new.email, ''), '@', 2));
  next_status text;
  next_verified_at timestamptz;
  next_display_name text;
begin
  next_display_name := left(
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), 'Student'),
    60
  );
  if new.email_confirmed_at is not null and exists (
    select 1 from public.allowed_university_domains as allowed
    where allowed.domain = email_domain
  ) then
    next_status := 'verified';
    next_verified_at := new.email_confirmed_at;
  else
    next_status := 'pending';
    next_verified_at := null;
  end if;

  insert into public.profiles (id, display_name, verification_status, verified_at)
  values (new.id, next_display_name, next_status, next_verified_at)
  on conflict (id) do update set
    display_name = case
      when nullif(btrim(new.raw_user_meta_data ->> 'display_name'), '') is not null
        then excluded.display_name
      else public.profiles.display_name
    end,
    verification_status = case
      when public.profiles.verification_status in ('rejected', 'suspended')
        then public.profiles.verification_status
      else excluded.verification_status
    end,
    verified_at = case
      when public.profiles.verification_status in ('rejected', 'suspended')
        then public.profiles.verified_at
      else excluded.verified_at
    end;
  return new;
end;
$$;

create trigger auth_users_sync_profile
  after insert or update of email, email_confirmed_at, raw_user_meta_data on auth.users
  for each row execute function public.sync_profile_from_auth_user();

create or replace function public.is_verified_student()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and verification_status = 'verified'
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role in ('moderator', 'admin')
  );
$$;

create or replace function public.is_listing_owner(p_listing_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.listings
    where id = p_listing_id and owner_id = (select auth.uid())
  );
$$;

create or replace function public.is_transaction_participant(p_request_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.transaction_requests as request
    join public.listings as listing on listing.id = request.listing_id
    where request.id = p_request_id
      and ((select auth.uid()) = request.requester_id or (select auth.uid()) = listing.owner_id)
  );
$$;

create or replace function public.can_review_transaction(
  p_request_id uuid,
  p_reviewee_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.transaction_requests as request
    join public.listings as listing on listing.id = request.listing_id
    where request.id = p_request_id
      and request.status = 'completed'
      and (
        (request.requester_id = (select auth.uid()) and listing.owner_id = p_reviewee_id)
        or (listing.owner_id = (select auth.uid()) and request.requester_id = p_reviewee_id)
      )
  );
$$;

create or replace function public.set_listing_status_timestamps()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'active' and exists (
    select 1 from public.transaction_requests
    where listing_id = new.id and status = 'accepted'
  ) then
    raise exception using
      errcode = '40001',
      message = 'A listing with an accepted request cannot be made active again.';
  end if;
  if new.status = 'active' and new.published_at is null then
    new.published_at := now();
  end if;
  if new.status in ('closed', 'removed') and new.closed_at is null then
    new.closed_at := now();
  end if;
  if new.status not in ('closed', 'removed') then
    new.closed_at := null;
  end if;
  return new;
end;
$$;

create trigger listings_set_status_timestamps
  before insert or update of status on public.listings
  for each row execute function public.set_listing_status_timestamps();

create or replace function public.notify_transaction_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  listing_owner uuid;
begin
  select owner_id into listing_owner from public.listings where id = new.listing_id;
  insert into public.notifications (recipient_id, event_type, listing_id, transaction_request_id)
  values (listing_owner, 'transaction_requested', new.listing_id, new.id);
  return new;
end;
$$;

create trigger transaction_requests_notify_owner
  after insert on public.transaction_requests
  for each row execute function public.notify_transaction_request();

create or replace function public.respond_to_transaction_request(
  p_request_id uuid,
  p_decision text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  request_row public.transaction_requests%rowtype;
  listing_row public.listings%rowtype;
  new_status text;
  notification_type text;
begin
  if not public.is_verified_student() then
    raise exception using errcode = '42501', message = 'Verified student access is required.';
  end if;
  if p_decision is null or p_decision not in ('accepted', 'declined') then
    raise exception using errcode = '22023', message = 'Decision must be accepted or declined.';
  end if;

  select * into request_row
  from public.transaction_requests
  where id = p_request_id
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Transaction request not found.';
  end if;
  select * into listing_row
  from public.listings
  where id = request_row.listing_id
  for update;
  if listing_row.owner_id <> (select auth.uid()) then
    raise exception using errcode = '42501', message = 'Only the listing owner can decide this request.';
  end if;
  if request_row.status <> 'pending' then
    raise exception using errcode = '40001', message = 'Only pending requests can be decided.';
  end if;

  if p_decision = 'accepted' then
    if listing_row.status <> 'active' then
      raise exception using errcode = '40001', message = 'This listing is no longer available.';
    end if;
    update public.listings set status = 'reserved' where id = listing_row.id;
    new_status := 'accepted';
    notification_type := 'transaction_accepted';
  else
    new_status := 'declined';
    notification_type := 'transaction_declined';
  end if;

  update public.transaction_requests
  set status = new_status, decided_at = now()
  where id = request_row.id;
  insert into public.notifications (recipient_id, event_type, listing_id, transaction_request_id)
  values (request_row.requester_id, notification_type, request_row.listing_id, request_row.id);
  return new_status;
end;
$$;

create or replace function public.cancel_transaction_request(p_request_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  request_row public.transaction_requests%rowtype;
  listing_owner uuid;
begin
  if not public.is_verified_student() then
    raise exception using errcode = '42501', message = 'Verified student access is required.';
  end if;

  select * into request_row
  from public.transaction_requests
  where id = p_request_id
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Transaction request not found.';
  end if;
  if request_row.requester_id <> (select auth.uid()) then
    raise exception using errcode = '42501', message = 'Only the requester can cancel this request.';
  end if;
  if request_row.status <> 'pending' then
    raise exception using errcode = '40001', message = 'Only pending requests can be cancelled.';
  end if;

  update public.transaction_requests set status = 'cancelled' where id = request_row.id;
  select owner_id into listing_owner from public.listings where id = request_row.listing_id;
  insert into public.notifications (recipient_id, event_type, listing_id, transaction_request_id)
  values (listing_owner, 'transaction_cancelled', request_row.listing_id, request_row.id);
  return 'cancelled';
end;
$$;

create or replace function public.complete_transaction_request(p_request_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  request_row public.transaction_requests%rowtype;
  listing_row public.listings%rowtype;
  current_user_id uuid := (select auth.uid());
  next_requester_completed_at timestamptz;
  next_owner_completed_at timestamptz;
  activity text;
begin
  if not public.is_verified_student() then
    raise exception using errcode = '42501', message = 'Verified student access is required.';
  end if;

  select * into request_row
  from public.transaction_requests
  where id = p_request_id
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Transaction request not found.';
  end if;
  select * into listing_row from public.listings where id = request_row.listing_id for update;
  if request_row.status <> 'accepted' then
    raise exception using errcode = '40001', message = 'Only accepted requests can be completed.';
  end if;
  if current_user_id = request_row.requester_id then
    next_requester_completed_at := coalesce(request_row.requester_completed_at, now());
    next_owner_completed_at := request_row.owner_completed_at;
  elsif current_user_id = listing_row.owner_id then
    next_requester_completed_at := request_row.requester_completed_at;
    next_owner_completed_at := coalesce(request_row.owner_completed_at, now());
  else
    raise exception using errcode = '42501', message = 'Only transaction participants can confirm completion.';
  end if;

  if next_requester_completed_at is not null and next_owner_completed_at is not null then
    update public.transaction_requests
    set status = 'completed',
        requester_completed_at = next_requester_completed_at,
        owner_completed_at = next_owner_completed_at,
        completed_at = now()
    where id = request_row.id;
    update public.listings set status = 'closed' where id = listing_row.id;
    activity := case listing_row.mode
      when 'sale' then 'sale_completed'
      when 'donation' then 'donation_completed'
      when 'lending' then 'lending_handoff_completed'
      else 'exchange_completed'
    end;
    insert into public.reuse_activity (profile_id, transaction_request_id, activity_type)
    values
      (request_row.requester_id, request_row.id, activity),
      (listing_row.owner_id, request_row.id, activity)
    on conflict (profile_id, transaction_request_id) do nothing;
    insert into public.notifications (recipient_id, event_type, listing_id, transaction_request_id)
    values
      (request_row.requester_id, 'transaction_completed', listing_row.id, request_row.id),
      (listing_row.owner_id, 'transaction_completed', listing_row.id, request_row.id);
    return 'completed';
  end if;

  update public.transaction_requests
  set requester_completed_at = next_requester_completed_at,
      owner_completed_at = next_owner_completed_at
  where id = request_row.id;
  return 'awaiting_other_participant';
end;
$$;

create or replace function public.review_report(
  p_report_id uuid,
  p_status text,
  p_reason text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  report_row public.reports%rowtype;
  action_type text;
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'Moderator access is required.';
  end if;
  if p_status is null or p_status not in ('in_review', 'actioned', 'dismissed')
    or p_reason is null or char_length(btrim(p_reason)) not between 1 and 1000
  then
    raise exception using errcode = '22023', message = 'A valid review status and reason are required.';
  end if;

  select * into report_row from public.reports where id = p_report_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Report not found.';
  end if;

  update public.reports
  set status = p_status,
      reviewed_by = (select auth.uid()),
      reviewed_at = case when p_status in ('actioned', 'dismissed') then now() else null end
  where id = report_row.id;
  action_type := case p_status
    when 'in_review' then 'report_review_started'
    when 'dismissed' then 'report_dismissed'
    else 'report_resolved'
  end;
  insert into public.moderation_actions (moderator_id, report_id, action, reason)
  values ((select auth.uid()), report_row.id, action_type, btrim(p_reason));
  return p_status;
end;
$$;

create or replace function public.moderate_listing(
  p_listing_id uuid,
  p_action text,
  p_reason text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  listing_row public.listings%rowtype;
  next_status text;
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'Moderator access is required.';
  end if;
  if p_action is null or p_action not in ('listing_removed', 'listing_restored')
    or p_reason is null or char_length(btrim(p_reason)) not between 1 and 1000
  then
    raise exception using errcode = '22023', message = 'A valid moderation action and reason are required.';
  end if;

  select * into listing_row from public.listings where id = p_listing_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'Listing not found.';
  end if;
  if p_action = 'listing_restored' and listing_row.status <> 'removed' then
    raise exception using errcode = '40001', message = 'Only removed listings can be restored.';
  end if;
  if p_action = 'listing_removed' and listing_row.status = 'removed' then
    raise exception using errcode = '40001', message = 'This listing is already removed.';
  end if;

  next_status := case p_action
    when 'listing_removed' then 'removed'
    else 'active'
  end;
  update public.listings set status = next_status where id = listing_row.id;
  insert into public.moderation_actions (moderator_id, target_listing_id, action, reason)
  values ((select auth.uid()), listing_row.id, p_action, btrim(p_reason));
  return next_status;
end;
$$;

alter table public.allowed_university_domains enable row level security;
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.listings enable row level security;
alter table public.listing_images enable row level security;
alter table public.wanted_requests enable row level security;
alter table public.transaction_requests enable row level security;
alter table public.reviews enable row level security;
alter table public.saved_listings enable row level security;
alter table public.notifications enable row level security;
alter table public.reports enable row level security;
alter table public.reuse_activity enable row level security;
alter table public.semester_campaigns enable row level security;
alter table public.moderation_actions enable row level security;

create policy profiles_select_self_or_admin on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy categories_select_verified on public.categories for select to authenticated
  using ((select public.is_verified_student()) and is_active);
create policy categories_admin_all on public.categories for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy listings_select_visible on public.listings for select to authenticated
  using (
    (
      (select public.is_verified_student())
      and (status in ('active', 'reserved') or owner_id = (select auth.uid()))
    )
    or (select public.is_admin())
  );
create policy listings_insert_owner on public.listings for insert to authenticated
  with check (
    (select public.is_verified_student())
    and owner_id = (select auth.uid())
    and status in ('draft', 'active')
  );
create policy listings_update_owner on public.listings for update to authenticated
  using ((select public.is_verified_student()) and owner_id = (select auth.uid()))
  with check (
    (select public.is_verified_student())
    and owner_id = (select auth.uid())
    and status in ('draft', 'active', 'paused', 'closed')
  );

create policy listing_images_select_visible on public.listing_images for select to authenticated
  using (
    (
      (select public.is_verified_student())
      and (
        (select public.is_listing_owner(listing_id))
        or exists (
          select 1 from public.listings
          where id = listing_id and status in ('active', 'reserved')
        )
      )
    )
    or (select public.is_admin())
  );
create policy listing_images_insert_owner on public.listing_images for insert to authenticated
  with check (
    (select public.is_verified_student())
    and (select public.is_listing_owner(listing_id))
    and exists (
      select 1 from public.listings
      where id = listing_id and status in ('draft', 'active', 'paused')
        and storage_path like (select auth.uid())::text || '/' || id::text || '/%'
    )
  );
create policy listing_images_update_owner on public.listing_images for update to authenticated
  using ((select public.is_verified_student()) and (select public.is_listing_owner(listing_id)))
  with check ((select public.is_verified_student()) and (select public.is_listing_owner(listing_id)));
create policy listing_images_delete_owner on public.listing_images for delete to authenticated
  using (
    (select public.is_verified_student())
    and (select public.is_listing_owner(listing_id))
  );

create policy wanted_requests_select_owner_or_open on public.wanted_requests for select to authenticated
  using (
    (
      (select public.is_verified_student())
      and (status = 'open' or requester_id = (select auth.uid()))
    )
    or (select public.is_admin())
  );
create policy wanted_requests_insert_owner on public.wanted_requests for insert to authenticated
  with check ((select public.is_verified_student()) and requester_id = (select auth.uid()));
create policy wanted_requests_update_owner on public.wanted_requests for update to authenticated
  using ((select public.is_verified_student()) and requester_id = (select auth.uid()))
  with check ((select public.is_verified_student()) and requester_id = (select auth.uid()));

create policy transaction_requests_select_participant_or_admin on public.transaction_requests for select to authenticated
  using (
    (
      (select public.is_verified_student())
      and (
        requester_id = (select auth.uid())
        or (select public.is_listing_owner(listing_id))
      )
    )
    or (select public.is_admin())
  );
create policy transaction_requests_insert_requester on public.transaction_requests for insert to authenticated
  with check (
    (select public.is_verified_student())
    and requester_id = (select auth.uid())
    and status = 'pending'
    and exists (
      select 1 from public.listings
      where id = listing_id and owner_id <> (select auth.uid()) and status = 'active'
    )
  );

create policy reviews_select_participants_or_admin on public.reviews for select to authenticated
  using (
    (
      (select public.is_verified_student())
      and (reviewer_id = (select auth.uid()) or reviewee_id = (select auth.uid()))
    )
    or (select public.is_admin())
  );
create policy reviews_insert_completed_participant on public.reviews for insert to authenticated
  with check (
    (select public.is_verified_student())
    and reviewer_id = (select auth.uid())
    and (select public.can_review_transaction(transaction_request_id, reviewee_id))
  );

create policy saved_listings_owner_all on public.saved_listings for all to authenticated
  using ((select public.is_verified_student()) and profile_id = (select auth.uid()))
  with check (
    (select public.is_verified_student())
    and profile_id = (select auth.uid())
    and exists (select 1 from public.listings where id = listing_id and status in ('active', 'reserved'))
  );

create policy notifications_select_recipient on public.notifications for select to authenticated
  using ((select public.is_verified_student()) and recipient_id = (select auth.uid()));
create policy notifications_update_read_state on public.notifications for update to authenticated
  using ((select public.is_verified_student()) and recipient_id = (select auth.uid()))
  with check ((select public.is_verified_student()) and recipient_id = (select auth.uid()));

create policy reports_select_reporter_or_admin on public.reports for select to authenticated
  using (
    (
      (select public.is_verified_student())
      and reporter_id = (select auth.uid())
    )
    or (select public.is_admin())
  );
create policy reports_insert_reporter on public.reports for insert to authenticated
  with check (
    (select public.is_verified_student())
    and reporter_id = (select auth.uid())
    and status = 'open'
    and reviewed_by is null
    and reviewed_at is null
    and (reported_profile_id is null or reported_profile_id <> (select auth.uid()))
    and (
      listing_id is null
      or not exists (
        select 1 from public.listings
        where id = listing_id and owner_id = (select auth.uid())
      )
    )
  );
create policy reuse_activity_select_owner_or_admin on public.reuse_activity for select to authenticated
  using (
    (
      (select public.is_verified_student())
      and profile_id = (select auth.uid())
    )
    or (select public.is_admin())
  );

create policy semester_campaigns_select_active on public.semester_campaigns for select to authenticated
  using (
    (
      (select public.is_verified_student())
      and status = 'active' and now() between starts_at and ends_at
    )
    or (select public.is_admin())
  );
create policy semester_campaigns_admin_insert on public.semester_campaigns for insert to authenticated
  with check ((select public.is_admin()) and created_by = (select auth.uid()));
create policy semester_campaigns_admin_update on public.semester_campaigns for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create policy moderation_actions_select_admin on public.moderation_actions for select to authenticated
  using ((select public.is_admin()));

revoke all on public.allowed_university_domains, public.profiles, public.categories,
  public.listings, public.listing_images, public.wanted_requests, public.transaction_requests,
  public.reviews, public.saved_listings, public.notifications, public.reports,
  public.reuse_activity, public.semester_campaigns, public.moderation_actions
  from anon, authenticated;

grant usage on schema public to authenticated, service_role;
grant select, update (display_name) on public.profiles to authenticated;
grant select, insert, update, delete on public.categories to authenticated;
grant select on public.listings to authenticated;
grant insert (owner_id, category_id, title, description, mode, condition, status,
  asking_price_minor, currency, lending_terms, exchange_terms) on public.listings to authenticated;
grant update (category_id, title, description, mode, condition, status,
  asking_price_minor, currency, lending_terms, exchange_terms) on public.listings to authenticated;
grant select, insert (listing_id, storage_path, alt_text, sort_order),
  update (alt_text, sort_order), delete on public.listing_images to authenticated;
grant select on public.wanted_requests to authenticated;
grant insert (requester_id, category_id, title, details, mode, expires_at),
  update (category_id, title, details, mode, status, expires_at) on public.wanted_requests to authenticated;
grant select on public.transaction_requests to authenticated;
grant insert (listing_id, requester_id, message, exchange_offer) on public.transaction_requests to authenticated;
grant select on public.reviews to authenticated;
grant insert (transaction_request_id, reviewer_id, reviewee_id, rating, comment) on public.reviews to authenticated;
grant select on public.saved_listings to authenticated;
grant insert (profile_id, listing_id), delete on public.saved_listings to authenticated;
grant select, update (read_at) on public.notifications to authenticated;
grant select on public.reports to authenticated;
grant insert (reporter_id, listing_id, reported_profile_id, reason, details) on public.reports to authenticated;
grant select on public.reuse_activity to authenticated;
grant select, insert, update on public.semester_campaigns to authenticated;
grant select on public.moderation_actions to authenticated;

grant all on public.allowed_university_domains, public.profiles, public.categories,
  public.listings, public.listing_images, public.wanted_requests, public.transaction_requests,
  public.reviews, public.saved_listings, public.notifications, public.reports,
  public.reuse_activity, public.semester_campaigns, public.moderation_actions
  to service_role;

revoke all on function public.touch_updated_at() from public, anon, authenticated;
revoke all on function public.enforce_allowed_email_domain() from public, anon, authenticated;
revoke all on function public.sync_profile_from_auth_user() from public, anon, authenticated;
revoke all on function public.set_listing_status_timestamps() from public, anon, authenticated;
revoke all on function public.notify_transaction_request() from public, anon, authenticated;
revoke all on function public.is_verified_student() from public, anon, authenticated;
revoke all on function public.is_admin() from public, anon, authenticated;
revoke all on function public.is_listing_owner(uuid) from public, anon, authenticated;
revoke all on function public.is_transaction_participant(uuid) from public, anon, authenticated;
revoke all on function public.can_review_transaction(uuid, uuid) from public, anon, authenticated;
revoke all on function public.respond_to_transaction_request(uuid, text) from public, anon, authenticated;
revoke all on function public.cancel_transaction_request(uuid) from public, anon, authenticated;
revoke all on function public.complete_transaction_request(uuid) from public, anon, authenticated;
revoke all on function public.review_report(uuid, text, text) from public, anon, authenticated;
revoke all on function public.moderate_listing(uuid, text, text) from public, anon, authenticated;

grant execute on function public.is_verified_student() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_listing_owner(uuid) to authenticated;
grant execute on function public.is_transaction_participant(uuid) to authenticated;
grant execute on function public.can_review_transaction(uuid, uuid) to authenticated;
grant execute on function public.respond_to_transaction_request(uuid, text) to authenticated;
grant execute on function public.cancel_transaction_request(uuid) to authenticated;
grant execute on function public.complete_transaction_request(uuid) to authenticated;
grant execute on function public.review_report(uuid, text, text) to authenticated;
grant execute on function public.moderate_listing(uuid, text, text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'listing-images',
  'listing-images',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy listing_images_storage_select on storage.objects for select to authenticated
  using (
    bucket_id = 'listing-images'
    and (
      (
        (select public.is_verified_student())
        and exists (
          select 1 from public.listings
          where id::text = (storage.foldername(name))[2]
            and owner_id::text = (storage.foldername(name))[1]
            and (owner_id = (select auth.uid()) or status in ('active', 'reserved'))
        )
      )
      or (select public.is_admin())
    )
  );
create policy listing_images_storage_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'listing-images'
    and (select public.is_verified_student())
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (storage.foldername(name))[2] ~ '^[0-9a-f-]{36}$'
    and exists (
      select 1 from public.listings
      where id::text = (storage.foldername(name))[2]
        and owner_id = (select auth.uid())
        and status in ('draft', 'active', 'paused')
    )
  );
create policy listing_images_storage_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'listing-images'
    and (select public.is_verified_student())
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (
      select 1 from public.listings
      where id::text = (storage.foldername(name))[2]
        and owner_id = (select auth.uid())
    )
  );
