alter table public.wanted_requests
  add column preferred_condition text not null default 'any'
    check (preferred_condition in ('any', 'new', 'very_good', 'good', 'fair')),
  add column preferred_modes text[] not null default '{}'::text[]
    check (preferred_modes <@ array['sale', 'donation', 'lending', 'exchange']::text[]),
  add column max_budget_minor bigint,
  add column currency text,
  add column required_date date,
  add column notes text,
  add column search_document tsvector generated always as (
    to_tsvector('simple'::regconfig,
      coalesce(title, '') || ' ' || coalesce(details, '') || ' ' || coalesce(notes, '')
    )
  ) stored,
  add constraint wanted_requests_notes_length
    check (notes is null or char_length(notes) <= 900),
  add constraint wanted_requests_budget_valid
    check (
      (max_budget_minor is null or max_budget_minor between 0 and 8999999999999999)
      and ((max_budget_minor is null) = (currency is null))
      and (currency is null or currency ~ '^[A-Z]{3}$')
    );

create index wanted_requests_search_document_idx
  on public.wanted_requests using gin (search_document);
create index wanted_requests_category_open_idx
  on public.wanted_requests (category_id, created_at desc)
  where status = 'open';

alter table public.notifications
  drop constraint notifications_event_type_check,
  add constraint notifications_event_type_check check (
    event_type in ('transaction_requested', 'transaction_accepted', 'transaction_declined',
      'transaction_cancelled', 'transaction_completed', 'campaign_update',
      'wanted_request_match', 'wanted_listing_match')
  );

create unique index notifications_wanted_match_once
  on public.notifications (
    event_type,
    recipient_id,
    listing_id,
    (payload ->> 'wanted_request_id')
  )
  where event_type in ('wanted_request_match', 'wanted_listing_match');

create or replace function public.wanted_matching_terms(p_text text)
returns tsquery
language sql
immutable
set search_path = ''
as $$
  select to_tsquery(
    'simple'::regconfig,
    coalesce((
      select array_to_string(array_agg(lexeme), ' | ')
      from unnest(tsvector_to_array(
        to_tsvector('simple'::regconfig, coalesce(p_text, ''))
      )) as terms(lexeme)
      where char_length(lexeme) > 2
        and lexeme not in (
          'and', 'are', 'for', 'from', 'have', 'in', 'is', 'it',
          'looking', 'need', 'of', 'on', 'or', 'please', 'that',
          'the', 'this', 'to', 'want', 'with', 'you'
        )
    ), '')
  );
$$;

create or replace function public.notify_wanted_request_matches()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  terms tsquery := public.wanted_matching_terms(concat_ws(' ', new.title, new.details, new.notes));
begin
  if new.status <> 'open'
    or (new.expires_at is not null and new.expires_at < current_date)
    or (new.required_date is not null and new.required_date < current_date)
  then
    return new;
  end if;

  insert into public.notifications (recipient_id, event_type, listing_id, payload)
  select listing.owner_id, 'wanted_request_match', listing.id,
    jsonb_build_object(
      'wanted_request_id', new.id,
      'wanted_title', new.title,
      'match_basis', case when listing.category_id = new.category_id then 'category' else 'keywords' end
    )
  from public.listings as listing
  where listing.status = 'active'
    and listing.owner_id <> new.requester_id
    and (
      listing.category_id = new.category_id
      or (terms <> ''::tsquery and listing.search_document @@ terms)
    )
    and (new.max_budget_minor is null or listing.asking_price_minor is null
      or (listing.currency = new.currency and listing.asking_price_minor <= new.max_budget_minor))
    and (cardinality(new.preferred_modes) = 0 or listing.mode = any(new.preferred_modes))
  on conflict do nothing;

  return new;
end;
$$;

create trigger wanted_requests_notify_matches
  after insert or update of status, category_id, title, details, preferred_condition,
    preferred_modes, max_budget_minor, currency, required_date, notes
  on public.wanted_requests
  for each row execute function public.notify_wanted_request_matches();

create or replace function public.notify_listing_wanted_matches()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status <> 'active' then
    return new;
  end if;

  insert into public.notifications (recipient_id, event_type, listing_id, payload)
  select wanted.requester_id, 'wanted_listing_match', new.id,
    jsonb_build_object(
      'wanted_request_id', wanted.id,
      'listing_title', new.title,
      'match_basis', case when wanted.category_id = new.category_id then 'category' else 'keywords' end
    )
  from public.wanted_requests as wanted
  where wanted.status = 'open'
    and (wanted.expires_at is null or wanted.expires_at >= current_date)
    and (wanted.required_date is null or wanted.required_date >= current_date)
    and wanted.requester_id <> new.owner_id
    and (
      wanted.category_id = new.category_id
      or (
        wanted.search_document @@ public.wanted_matching_terms(
          concat_ws(' ', new.title, new.description, new.additional_details)
        )
      )
    )
    and (wanted.max_budget_minor is null or new.asking_price_minor is null
      or (new.currency = wanted.currency and new.asking_price_minor <= wanted.max_budget_minor))
    and (cardinality(wanted.preferred_modes) = 0 or new.mode = any(wanted.preferred_modes))
  on conflict do nothing;

  return new;
end;
$$;

create trigger listings_notify_wanted_matches
  after insert or update of status, category_id, title, description, additional_details,
    mode, condition, asking_price_minor
  on public.listings
  for each row execute function public.notify_listing_wanted_matches();

create policy wanted_requests_delete_owner on public.wanted_requests for delete to authenticated
  using ((select public.is_verified_student()) and requester_id = (select auth.uid()));

grant insert (
  requester_id, category_id, title, details, mode, expires_at, preferred_condition,
  preferred_modes, max_budget_minor, currency, required_date, notes
) on public.wanted_requests to authenticated;
grant update (
  category_id, title, details, mode, status, expires_at, preferred_condition,
  preferred_modes, max_budget_minor, currency, required_date, notes
) on public.wanted_requests to authenticated;
grant delete on public.wanted_requests to authenticated;

revoke all on function public.notify_wanted_request_matches() from public, anon, authenticated;
revoke all on function public.notify_listing_wanted_matches() from public, anon, authenticated;
revoke all on function public.wanted_matching_terms(text) from public, anon, authenticated;
