alter table public.transaction_requests
  add column expires_at timestamptz not null default (now() + interval '30 days'),
  add column method text;

update public.transaction_requests as request
set method = case listing.mode
  when 'sale' then 'purchase'
  when 'donation' then 'donation'
  when 'lending' then 'borrow'
  when 'exchange' then 'exchange'
end
from public.listings as listing
where listing.id = request.listing_id;

alter table public.transaction_requests
  alter column method set not null,
  alter column method set default 'purchase',
  add constraint transaction_requests_method_check
    check (method in ('purchase', 'donation', 'borrow', 'exchange'));

alter table public.transaction_requests
  drop constraint transaction_requests_status_check;

update public.transaction_requests
set status = 'rejected'
where status = 'declined';

alter table public.transaction_requests
  add constraint transaction_requests_status_check
    check (status in ('pending', 'accepted', 'rejected', 'cancelled', 'expired', 'completed'));

create unique index transaction_requests_one_accepted_per_listing
  on public.transaction_requests (listing_id)
  where status = 'accepted';

create or replace function public.set_transaction_request_method()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select case listing.mode
    when 'sale' then 'purchase'
    when 'donation' then 'donation'
    when 'lending' then 'borrow'
    when 'exchange' then 'exchange'
  end into new.method
  from public.listings as listing
  where listing.id = new.listing_id;
  if not found then
    raise exception using errcode = 'P0002', message = 'Listing not found.';
  end if;
  return new;
end;
$$;

create trigger transaction_requests_set_method
  before insert on public.transaction_requests
  for each row execute function public.set_transaction_request_method();

alter table public.reports
  add column review_id uuid references public.reviews(id) on delete restrict,
  drop constraint reports_single_target,
  add constraint reports_single_target check (
    (listing_id is not null)::integer
    + (reported_profile_id is not null)::integer
    + (review_id is not null)::integer = 1
  ),
  drop constraint reports_reason_check,
  add constraint reports_reason_check check (
    reason in (
      'unsafe_item', 'misleading_listing', 'harassment', 'spam', 'other',
      'suspicious_listing', 'misleading_description', 'inappropriate_content',
      'fraudulent_behavior', 'abusive_review'
    )
  );

alter table public.notifications
  drop constraint notifications_event_type_check,
  add constraint notifications_event_type_check check (
    event_type in (
      'transaction_requested', 'transaction_accepted', 'transaction_declined',
      'transaction_rejected', 'transaction_cancelled', 'transaction_expired', 'transaction_completed',
      'campaign_update', 'wanted_request_match', 'wanted_listing_match', 'review_received'
    )
  );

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
  if p_decision is null or p_decision not in ('accepted', 'rejected') then
    raise exception using errcode = '22023', message = 'Decision must be accepted or rejected.';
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

  if request_row.expires_at <= now() then
    update public.transaction_requests
    set status = 'expired', decided_at = now()
    where id = request_row.id;
    insert into public.notifications (recipient_id, event_type, listing_id, transaction_request_id)
    values (request_row.requester_id, 'transaction_expired', listing_row.id, request_row.id);
    return 'expired';
  end if;

  if p_decision = 'accepted' then
    if listing_row.status <> 'active' then
      raise exception using errcode = '40001', message = 'This listing is no longer available.';
    end if;
    update public.listings set status = 'reserved' where id = listing_row.id;
    new_status := 'accepted';
    notification_type := 'transaction_accepted';
  else
    new_status := 'rejected';
    notification_type := 'transaction_rejected';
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
  listing_row public.listings%rowtype;
  current_user_id uuid := (select auth.uid());
  recipient_id uuid;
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
  select * into listing_row
  from public.listings
  where id = request_row.listing_id
  for update;

  if current_user_id = request_row.requester_id then
    recipient_id := listing_row.owner_id;
  elsif current_user_id = listing_row.owner_id then
    recipient_id := request_row.requester_id;
  else
    raise exception using errcode = '42501', message = 'Only transaction participants can cancel this request.';
  end if;
  if request_row.status not in ('pending', 'accepted') then
    raise exception using errcode = '40001', message = 'Only pending or accepted requests can be cancelled.';
  end if;

  update public.transaction_requests set status = 'cancelled' where id = request_row.id;
  if request_row.status = 'accepted' then
    update public.listings set status = 'active' where id = listing_row.id and status = 'reserved';
  end if;
  insert into public.notifications (recipient_id, event_type, listing_id, transaction_request_id)
  values (recipient_id, 'transaction_cancelled', request_row.listing_id, request_row.id);
  return 'cancelled';
end;
$$;

create or replace function public.expire_my_transaction_requests()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  expired_count integer;
begin
  if not public.is_verified_student() then
    raise exception using errcode = '42501', message = 'Verified student access is required.';
  end if;

  with expired as (
    update public.transaction_requests as request
    set status = 'expired', decided_at = now()
    from public.listings as listing
    where listing.id = request.listing_id
      and request.status = 'pending'
      and request.expires_at <= now()
      and (request.requester_id = (select auth.uid()) or listing.owner_id = (select auth.uid()))
    returning request.id, request.listing_id, request.requester_id, listing.owner_id
  ), notices as (
    insert into public.notifications (recipient_id, event_type, listing_id, transaction_request_id)
    select case when expired.requester_id = (select auth.uid()) then expired.owner_id else expired.requester_id end,
      'transaction_expired', expired.listing_id, expired.id
    from expired
    returning id
  )
  select count(*) into expired_count from expired;
  return expired_count;
end;
$$;

create or replace function public.notify_review_received()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  listing_id uuid;
begin
  select request.listing_id into listing_id
  from public.transaction_requests as request
  where request.id = new.transaction_request_id;
  insert into public.notifications (recipient_id, event_type, listing_id, transaction_request_id, payload)
  values (
    new.reviewee_id,
    'review_received',
    listing_id,
    new.transaction_request_id,
    jsonb_build_object('rating', new.rating)
  );
  return new;
end;
$$;

create trigger reviews_notify_reviewee
  after insert on public.reviews
  for each row execute function public.notify_review_received();

drop policy reports_insert_reporter on public.reports;
create policy reports_insert_reporter on public.reports for insert to authenticated
  with check (
    (select public.is_verified_student())
    and reporter_id = (select auth.uid())
    and status = 'open'
    and reviewed_by is null
    and reviewed_at is null
    and (reported_profile_id is null or reported_profile_id <> (select auth.uid()))
    and (
      (
        listing_id is not null
        and reported_profile_id is null
        and review_id is null
        and not exists (
          select 1 from public.listings
          where id = listing_id and owner_id = (select auth.uid())
        )
      )
      or (
        reported_profile_id is not null
        and listing_id is null
        and review_id is null
      )
      or (
        review_id is not null
        and listing_id is null
        and reported_profile_id is null
        and reason = 'abusive_review'
        and exists (
          select 1 from public.reviews
          where id = review_id and reviewee_id = (select auth.uid())
        )
      )
    )
  );

create or replace function public.announce_campaign(
  p_title text,
  p_message text
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  recipient_count integer;
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'Administrator access is required.';
  end if;
  if p_title is null or char_length(btrim(p_title)) not between 1 and 120
    or p_message is null or char_length(btrim(p_message)) not between 1 and 1000
  then
    raise exception using errcode = '22023', message = 'A title and message are required.';
  end if;

  insert into public.notifications (recipient_id, event_type, payload)
  select profile.id, 'campaign_update',
    jsonb_build_object('title', btrim(p_title), 'message', btrim(p_message))
  from public.profiles as profile
  where profile.verification_status = 'verified';
  get diagnostics recipient_count = row_count;
  return recipient_count;
end;
$$;

revoke all on function public.respond_to_transaction_request(uuid, text) from public, anon, authenticated;
grant execute on function public.respond_to_transaction_request(uuid, text) to authenticated;
revoke all on function public.cancel_transaction_request(uuid) from public, anon, authenticated;
grant execute on function public.cancel_transaction_request(uuid) to authenticated;
revoke all on function public.expire_my_transaction_requests() from public, anon, authenticated;
grant execute on function public.expire_my_transaction_requests() to authenticated;
revoke all on function public.announce_campaign(text, text) from public, anon, authenticated;
grant execute on function public.announce_campaign(text, text) to authenticated;
revoke all on function public.notify_review_received() from public, anon, authenticated;
revoke all on function public.set_transaction_request_method() from public, anon, authenticated;
grant select, insert (transaction_request_id, reviewer_id, reviewee_id, rating, comment) on public.reviews to authenticated;
grant insert (review_id) on public.reports to authenticated;
