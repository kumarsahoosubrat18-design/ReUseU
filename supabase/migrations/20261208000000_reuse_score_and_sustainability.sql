alter table public.listings
  add column estimated_weight_kg numeric(8, 3)
    check (estimated_weight_kg is null or estimated_weight_kg between 0.001 and 1000);

alter table public.reuse_activity
  add column participant_role text;

update public.reuse_activity as activity
set participant_role = case
  when activity.profile_id = request.requester_id then 'requester'
  when activity.profile_id = listing.owner_id then 'owner'
end
from public.transaction_requests as request
join public.listings as listing on listing.id = request.listing_id
where request.id = activity.transaction_request_id;

alter table public.reuse_activity
  alter column participant_role set not null,
  add constraint reuse_activity_participant_role_check
    check (participant_role in ('requester', 'owner'));

create or replace function public.guard_reuse_activity_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  request_row public.transaction_requests%rowtype;
  listing_row public.listings%rowtype;
  expected_activity text;
begin
  select * into request_row
  from public.transaction_requests
  where id = new.transaction_request_id;
  if not found or request_row.status <> 'completed' then
    raise exception using errcode = '23514', message = 'Reuse points require a completed transaction.';
  end if;

  select * into listing_row
  from public.listings
  where id = request_row.listing_id;
  if new.profile_id = request_row.requester_id then
    new.participant_role := 'requester';
  elsif new.profile_id = listing_row.owner_id then
    new.participant_role := 'owner';
  else
    raise exception using errcode = '23514', message = 'Reuse activity must belong to a transaction participant.';
  end if;

  expected_activity := case listing_row.mode
    when 'sale' then 'sale_completed'
    when 'donation' then 'donation_completed'
    when 'lending' then 'lending_handoff_completed'
    else 'exchange_completed'
  end;
  if new.activity_type <> expected_activity then
    raise exception using errcode = '23514', message = 'Reuse activity must match the completed listing method.';
  end if;
  return new;
end;
$$;

create trigger reuse_activity_validate_insert
  before insert on public.reuse_activity
  for each row execute function public.guard_reuse_activity_insert();

create or replace view public.reuse_activity_history
with (security_invoker = false) as
select
  activity.id,
  activity.profile_id,
  activity.transaction_request_id,
  activity.participant_role,
  activity.activity_type,
  activity.created_at,
  listing.id as listing_id,
  listing.title as listing_title,
  category.id as category_id,
  category.name as category_name,
  listing.mode,
  listing.asking_price_minor,
  listing.original_price_minor,
  listing.currency,
  listing.estimated_weight_kg,
  case
    when activity.activity_type = 'donation_completed' and activity.participant_role = 'owner' then 15
    when activity.activity_type = 'exchange_completed' then 15
    when activity.activity_type = 'lending_handoff_completed' then 13
    else 10
  end::integer as points
from public.reuse_activity as activity
join public.transaction_requests as request on request.id = activity.transaction_request_id
join public.listings as listing on listing.id = request.listing_id
join public.categories as category on category.id = listing.category_id
where activity.profile_id = (select auth.uid())
  and (select public.is_verified_student());

create or replace view public.reuse_savings_history
with (security_invoker = false) as
select
  activity.profile_id,
  activity.transaction_request_id,
  activity.created_at,
  listing.title as listing_title,
  listing.mode,
  listing.currency,
  case
    when listing.mode = 'sale'
      and listing.original_price_minor is not null
      and listing.asking_price_minor is not null
      and listing.currency is not null
      then greatest(listing.original_price_minor - listing.asking_price_minor, 0)
    when listing.mode in ('donation', 'lending')
      and listing.original_price_minor is not null
      and listing.currency is not null
      then listing.original_price_minor
    else null
  end::bigint as estimated_savings_minor,
  case
    when listing.mode = 'sale' and listing.original_price_minor is not null
      then 'replacement value minus asking price'
    when listing.mode in ('donation', 'lending') and listing.original_price_minor is not null
      then 'user-provided estimated replacement value'
    else null
  end::text as savings_basis
from public.reuse_activity as activity
join public.transaction_requests as request on request.id = activity.transaction_request_id
join public.listings as listing on listing.id = request.listing_id
where activity.profile_id = (select auth.uid())
  and activity.participant_role = 'requester'
  and (select public.is_verified_student());

create or replace view public.reuse_student_scores
with (security_invoker = false) as
select
  ranked.profile_id,
  ranked.full_name,
  ranked.score,
  ranked.successful_transactions,
  ranked.items_reused,
  ranked.donations,
  ranked.borrowing_transactions,
  ranked.lending_transactions,
  ranked.exchanges,
  dense_rank() over (order by ranked.score desc, ranked.successful_transactions desc) as campus_rank
from (
  select
    profile.id as profile_id,
    profile.full_name,
    coalesce(sum(case
      when activity.id is null then 0
      when activity.activity_type = 'donation_completed' and activity.participant_role = 'owner' then 15
      when activity.activity_type = 'exchange_completed' then 15
      when activity.activity_type = 'lending_handoff_completed' then 13
      else 10
    end), 0)::integer as score,
    count(distinct activity.transaction_request_id)::integer as successful_transactions,
    count(distinct activity.transaction_request_id)::integer as items_reused,
    count(distinct activity.transaction_request_id)
      filter (where activity.activity_type = 'donation_completed' and activity.participant_role = 'owner')::integer as donations,
    count(distinct activity.transaction_request_id)
      filter (where activity.activity_type = 'lending_handoff_completed' and activity.participant_role = 'requester')::integer as borrowing_transactions,
    count(distinct activity.transaction_request_id)
      filter (where activity.activity_type = 'lending_handoff_completed' and activity.participant_role = 'owner')::integer as lending_transactions,
    count(distinct activity.transaction_request_id)
      filter (where activity.activity_type = 'exchange_completed')::integer as exchanges
  from public.profiles as profile
  left join public.reuse_activity as activity on activity.profile_id = profile.id
  left join public.transaction_requests as request on request.id = activity.transaction_request_id
  left join public.listings as listing on listing.id = request.listing_id
  where profile.verification_status = 'verified'
    and (select public.is_verified_student())
  group by profile.id, profile.full_name
) as ranked;

create or replace view public.reuse_campus_summary
with (security_invoker = false) as
select
  count(distinct request.id)::integer as successful_transactions,
  count(distinct request.id)::integer as items_reused,
  count(distinct request.id) filter (where listing.mode = 'donation')::integer as donations,
  count(distinct request.id) filter (where listing.mode = 'lending')::integer as borrowing_transactions,
  count(distinct request.id) filter (where listing.mode = 'exchange')::integer as exchanges,
  (select count(distinct activity.profile_id)::integer
   from public.reuse_activity as activity
   join public.profiles as profile on profile.id = activity.profile_id
   where profile.verification_status = 'verified') as participating_students,
  coalesce(sum(listing.estimated_weight_kg), 0)::numeric(12, 3) as estimated_weight_kg
from (
  select distinct request.id, request.listing_id
  from public.transaction_requests as request
  join public.reuse_activity as activity on activity.transaction_request_id = request.id
  where request.status = 'completed'
) as request
join public.listings as listing on listing.id = request.listing_id
where (select public.is_verified_student());

create or replace view public.reuse_category_summary
with (security_invoker = false) as
select
  category.id as category_id,
  category.name as category_name,
  count(distinct request.id)::integer as items_reused
from public.transaction_requests as request
join public.listings as listing on listing.id = request.listing_id
join public.categories as category on category.id = listing.category_id
where request.status = 'completed'
  and (select public.is_verified_student())
group by category.id, category.name;

create or replace view public.reuse_savings_summary
with (security_invoker = false) as
select
  listing.currency,
  sum(case
    when listing.mode = 'sale' and listing.original_price_minor is not null and listing.asking_price_minor is not null
      then greatest(listing.original_price_minor - listing.asking_price_minor, 0)
    when listing.mode in ('donation', 'lending') and listing.original_price_minor is not null
      then listing.original_price_minor
    else null
  end)::bigint as estimated_savings_minor,
  count(*)::integer as transactions_with_estimates
from public.transaction_requests as request
join public.listings as listing on listing.id = request.listing_id
where request.status = 'completed'
  and request.requester_id in (
    select profile.id from public.profiles as profile
    where profile.verification_status = 'verified'
  )
  and listing.original_price_minor is not null
  and listing.currency is not null
  and listing.mode in ('sale', 'donation', 'lending')
  and (select public.is_verified_student())
group by listing.currency;

create or replace view public.student_public_profiles
with (security_invoker = false) as
select
  profile.id,
  profile.full_name,
  profile.department,
  profile.program,
  profile.academic_year,
  profile.biography,
  profile.avatar_path,
  coalesce(scores.successful_transactions, 0)::integer as completed_transactions,
  coalesce(scores.score, 0)::integer as reuse_score,
  ratings.average_rating,
  coalesce(ratings.review_count, 0)::integer as review_count
from public.profiles as profile
left join public.reuse_student_scores as scores on scores.profile_id = profile.id
left join lateral (
  select avg(review.rating)::numeric(3, 2) as average_rating, count(*) as review_count
  from public.reviews as review
  where review.reviewee_id = profile.id
) as ratings on true
where profile.verification_status = 'verified'
  and (select public.is_verified_student());

grant insert (estimated_weight_kg) on public.listings to authenticated;
grant update (estimated_weight_kg) on public.listings to authenticated;
grant select on public.reuse_activity_history, public.reuse_savings_history,
  public.reuse_student_scores, public.reuse_campus_summary,
  public.reuse_category_summary, public.reuse_savings_summary
  to authenticated;
revoke all on function public.guard_reuse_activity_insert() from public, anon, authenticated;
grant select on public.student_public_profiles to authenticated;
