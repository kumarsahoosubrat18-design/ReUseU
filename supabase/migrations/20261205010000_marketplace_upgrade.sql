alter table public.listings
  add column original_price_minor bigint,
  add column meeting_location text,
  add column availability_notes text,
  add column additional_details text,
  add column lending_duration text,
  add column creation_key uuid,
  add column search_document tsvector generated always as (
    to_tsvector('simple'::regconfig,
      coalesce(title, '') || ' ' ||
      coalesce(description, '') || ' ' ||
      coalesce(additional_details, '') || ' ' ||
      coalesce(lending_terms, '') || ' ' ||
      coalesce(lending_duration, '') || ' ' ||
      coalesce(exchange_terms, '') || ' ' ||
      coalesce(availability_notes, '')
    )
  ) stored;

alter table public.listings
  drop constraint listings_price_by_mode,
  drop constraint listings_status_check,
  add constraint listings_price_by_mode check (
    (
      (mode = 'sale' and asking_price_minor is not null and asking_price_minor >= 0)
      or (mode <> 'sale' and asking_price_minor is null)
    )
    and (original_price_minor is null or original_price_minor >= 0)
    and (asking_price_minor is null or asking_price_minor < 9000000000000000)
    and ((asking_price_minor is not null or original_price_minor is not null) = (currency is not null))
    and (currency is null or currency ~ '^[A-Z]{3}$')
  ),
  add constraint listings_original_price_by_mode check (
    original_price_minor is null or original_price_minor < 9000000000000000
  ),
  add constraint listings_meeting_location_length check (
    meeting_location is null or char_length(meeting_location) between 1 and 240
  ),
  add constraint listings_availability_notes_length check (
    availability_notes is null or char_length(availability_notes) <= 500
  ),
  add constraint listings_additional_details_length check (
    additional_details is null or char_length(additional_details) <= 1200
  ),
  add constraint listings_lending_duration_length check (
    lending_duration is null or char_length(lending_duration) <= 120
  ),
  add constraint listings_mode_specific_terms check (
    (mode = 'lending' or lending_duration is null)
    and (mode = 'exchange' or exchange_terms is null)
  ),
  add constraint listings_status_check check (
    status in ('draft', 'active', 'reserved', 'paused', 'completed', 'archived', 'closed', 'removed')
  );

create unique index listings_creation_key_unique on public.listings (owner_id, creation_key)
  where creation_key is not null;
create index listings_search_document_idx on public.listings using gin (search_document);
create index listings_category_status_created_idx on public.listings (category_id, status, created_at desc);
create index listings_status_price_idx on public.listings (status, asking_price_minor);
drop index if exists public.listings_search_idx;

insert into public.categories (name, slug, sort_order) values
  ('Components and circuit materials', 'components-circuit-materials', 80),
  ('Furniture', 'furniture', 90),
  ('Sports equipment', 'sports-equipment', 100),
  ('Other', 'other', 110)
on conflict (slug) do update set
  name = excluded.name,
  is_active = true,
  sort_order = excluded.sort_order;

update public.categories
set name = 'Textbooks and academic books'
where slug = 'textbooks';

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
  if new.status in ('completed', 'archived', 'closed', 'removed') and new.closed_at is null then
    new.closed_at := now();
  end if;
  if new.status not in ('completed', 'archived', 'closed', 'removed') then
    new.closed_at := null;
  end if;
  return new;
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
    update public.listings set status = 'completed' where id = listing_row.id;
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

create or replace function public.is_listing_requester(p_listing_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.transaction_requests as request
    where request.listing_id = p_listing_id
      and request.requester_id = (select auth.uid())
  );
$$;

create or replace function public.remove_saved_listing_when_unavailable()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status in ('completed', 'archived', 'closed', 'removed')
    and old.status not in ('completed', 'archived', 'closed', 'removed')
  then
    delete from public.saved_listings where listing_id = new.id;
  end if;
  return new;
end;
$$;

create trigger listings_remove_saved_when_unavailable
  after update of status on public.listings
  for each row execute function public.remove_saved_listing_when_unavailable();

delete from public.saved_listings as saved
using public.listings as listing
where listing.id = saved.listing_id
  and listing.status in ('completed', 'archived', 'closed', 'removed');

drop policy listings_update_owner on public.listings;
drop policy listings_select_visible on public.listings;
create policy listings_select_visible on public.listings for select to authenticated
  using (
    (
      (select public.is_verified_student())
      and (
        status in ('active', 'reserved')
        or owner_id = (select auth.uid())
        or (select public.is_listing_requester(id))
      )
    )
    or (select public.is_admin())
  );
create policy listings_update_owner on public.listings for update to authenticated
  using (
    (select public.is_verified_student())
    and owner_id = (select auth.uid())
    and status in ('draft', 'active', 'paused')
  )
  with check (
    (select public.is_verified_student())
    and owner_id = (select auth.uid())
    and status in ('draft', 'active', 'paused', 'archived')
  );

grant insert (original_price_minor, meeting_location, availability_notes, additional_details,
  lending_duration, creation_key) on public.listings to authenticated;
grant update (original_price_minor, meeting_location, availability_notes, additional_details,
  lending_duration) on public.listings to authenticated;

with duplicate_open_requests as (
  select id,
         row_number() over (
           partition by listing_id, requester_id
           order by (status = 'accepted') desc, created_at desc, id desc
         ) as position
  from public.transaction_requests
  where status in ('pending', 'accepted')
)
update public.transaction_requests as request
set status = 'cancelled',
    updated_at = now()
from duplicate_open_requests as duplicate
where request.id = duplicate.id
  and duplicate.position > 1
  and request.status = 'pending';

create unique index transaction_requests_one_open_per_requester
  on public.transaction_requests (listing_id, requester_id)
  where status in ('pending', 'accepted');

revoke all on function public.is_listing_requester(uuid) from public, anon, authenticated;
grant execute on function public.is_listing_requester(uuid) to authenticated;
revoke all on function public.remove_saved_listing_when_unavailable() from public, anon, authenticated;
revoke all on function public.complete_transaction_request(uuid) from public, anon, authenticated;
grant execute on function public.complete_transaction_request(uuid) to authenticated;
