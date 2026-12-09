alter table public.listings
  add column campaign_id uuid references public.semester_campaigns(id) on delete set null;

create index listings_campaign_id_idx on public.listings (campaign_id) where campaign_id is not null;

create or replace function public.validate_listing_campaign()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.campaign_id is null then
    return new;
  end if;
  if not exists (
    select 1
    from public.semester_campaigns as campaign
    where campaign.id = new.campaign_id
      and campaign.status = 'active'
      and now() between campaign.starts_at and campaign.ends_at
  ) then
    raise exception using errcode = '22023', message = 'Listings can join an active Semester Switch campaign only during its dates.';
  end if;
  return new;
end;
$$;

create trigger listings_validate_campaign
  before insert or update of campaign_id on public.listings
  for each row execute function public.validate_listing_campaign();

drop policy semester_campaigns_select_active on public.semester_campaigns;
create policy semester_campaigns_select_visible on public.semester_campaigns for select to authenticated
  using (
    (
      (select public.is_verified_student())
      and status in ('active', 'completed')
    )
    or (select public.is_admin())
  );

create or replace function public.notify_semester_campaign_students()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status <> 'active' then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.title = old.title and new.description = old.description
    and new.starts_at = old.starts_at and new.ends_at = old.ends_at and old.status = 'active'
  then
    return new;
  end if;

  insert into public.notifications (recipient_id, event_type, payload)
  select profile.id, 'campaign_update',
    jsonb_build_object(
      'title', new.title,
      'message', new.description,
      'campaign_id', new.id
    )
  from public.profiles as profile
  where profile.verification_status = 'verified';
  return new;
end;
$$;

create trigger semester_campaigns_notify_students
  after insert or update of title, description, starts_at, ends_at, status
  on public.semester_campaigns
  for each row execute function public.notify_semester_campaign_students();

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
  listing.campaign_id,
  (
    case
      when activity.activity_type = 'donation_completed' and activity.participant_role = 'owner' then 15
      when activity.activity_type = 'exchange_completed' then 15
      when activity.activity_type = 'lending_handoff_completed' then 13
      else 10
    end + case
      when campaign.id is not null and request.completed_at between campaign.starts_at and campaign.ends_at then 5
      else 0
    end
  )::integer as points
from public.reuse_activity as activity
join public.transaction_requests as request on request.id = activity.transaction_request_id
join public.listings as listing on listing.id = request.listing_id
join public.categories as category on category.id = listing.category_id
left join public.semester_campaigns as campaign on campaign.id = listing.campaign_id
where activity.profile_id = (select auth.uid())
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
  dense_rank() over (order by ranked.score desc, ranked.successful_transactions desc) as campus_rank,
  ranked.campaign_points
from (
  select
    profile.id as profile_id,
    profile.full_name,
    coalesce(sum(
      case
        when activity.id is null then 0
        when activity.activity_type = 'donation_completed' and activity.participant_role = 'owner' then 15
        when activity.activity_type = 'exchange_completed' then 15
        when activity.activity_type = 'lending_handoff_completed' then 13
        else 10
      end + case
        when campaign.id is not null and request.completed_at between campaign.starts_at and campaign.ends_at then 5
        else 0
      end
    ), 0)::integer as score,
    count(distinct activity.transaction_request_id)::integer as successful_transactions,
    count(distinct activity.transaction_request_id)::integer as items_reused,
    count(distinct activity.transaction_request_id)
      filter (where activity.activity_type = 'donation_completed' and activity.participant_role = 'owner')::integer as donations,
    count(distinct activity.transaction_request_id)
      filter (where activity.activity_type = 'lending_handoff_completed' and activity.participant_role = 'requester')::integer as borrowing_transactions,
    count(distinct activity.transaction_request_id)
      filter (where activity.activity_type = 'lending_handoff_completed' and activity.participant_role = 'owner')::integer as lending_transactions,
    count(distinct activity.transaction_request_id)
      filter (where activity.activity_type = 'exchange_completed')::integer as exchanges,
    (count(distinct activity.transaction_request_id)
      filter (
        where campaign.id is not null
          and request.completed_at between campaign.starts_at and campaign.ends_at
      ) * 5)::integer as campaign_points
  from public.profiles as profile
  left join public.reuse_activity as activity on activity.profile_id = profile.id
  left join public.transaction_requests as request on request.id = activity.transaction_request_id
  left join public.listings as listing on listing.id = request.listing_id
  left join public.semester_campaigns as campaign on campaign.id = listing.campaign_id
  where profile.verification_status = 'verified'
    and (select public.is_verified_student())
  group by profile.id, profile.full_name
) as ranked;

create or replace view public.reuse_semester_summary
with (security_invoker = false) as
select
  case when extract(month from request.completed_at) <= 6 then 'Spring/Summer' else 'Fall/Winter' end as semester,
  extract(year from request.completed_at)::integer as calendar_year,
  count(distinct request.id)::integer as completed_transactions,
  count(distinct activity.profile_id)::integer as participating_students,
  count(distinct request.id) filter (where listing.mode = 'donation')::integer as donations,
  count(distinct request.id) filter (where listing.mode = 'lending')::integer as borrowing_transactions,
  count(distinct request.id) filter (where listing.mode = 'exchange')::integer as exchanges
from public.transaction_requests as request
join public.listings as listing on listing.id = request.listing_id
join public.reuse_activity as activity on activity.transaction_request_id = request.id
where request.status = 'completed'
  and (select public.is_verified_student())
group by 1, 2;

create or replace view public.semester_campaign_summary
with (security_invoker = false) as
select
  campaign.id as campaign_id,
  count(distinct request.id)::integer as items_shared,
  count(distinct activity.profile_id)::integer as participating_students,
  count(distinct request.id) filter (where listing.mode = 'donation')::integer as donations,
  count(distinct request.id) filter (where listing.mode = 'lending')::integer as borrowing_transactions,
  count(distinct request.id) filter (where listing.mode = 'exchange')::integer as exchanges
from public.semester_campaigns as campaign
left join public.listings as listing on listing.campaign_id = campaign.id
left join public.transaction_requests as request
  on request.listing_id = listing.id
  and request.status = 'completed'
  and request.completed_at between campaign.starts_at and campaign.ends_at
left join public.reuse_activity as activity on activity.transaction_request_id = request.id
where (select public.is_verified_student())
  and campaign.status in ('active', 'completed')
group by campaign.id;

create or replace view public.semester_campaign_items
with (security_invoker = false) as
select distinct
  campaign.id as campaign_id,
  listing.id as listing_id,
  listing.title,
  category.name as category_name,
  listing.mode,
  listing.estimated_weight_kg,
  request.completed_at
from public.semester_campaigns as campaign
join public.listings as listing on listing.campaign_id = campaign.id
join public.categories as category on category.id = listing.category_id
join public.transaction_requests as request
  on request.listing_id = listing.id
  and request.status = 'completed'
  and request.completed_at between campaign.starts_at and campaign.ends_at
where (select public.is_verified_student())
  and campaign.status in ('active', 'completed');

create or replace view public.semester_campaign_leaderboard
with (security_invoker = false) as
select
  ranked.campaign_id,
  ranked.profile_id,
  ranked.full_name,
  ranked.items_shared,
  ranked.points,
  dense_rank() over (partition by ranked.campaign_id order by ranked.points desc, ranked.items_shared desc) as campaign_rank
from (
  select
    listing.campaign_id,
    profile.id as profile_id,
    profile.full_name,
    count(distinct request.id)::integer as items_shared,
    sum(
      case
        when activity.activity_type = 'donation_completed' and activity.participant_role = 'owner' then 20
        when activity.activity_type = 'exchange_completed' then 20
        when activity.activity_type = 'lending_handoff_completed' then 18
        else 15
      end
    )::integer as points
  from public.reuse_activity as activity
  join public.profiles as profile on profile.id = activity.profile_id
  join public.transaction_requests as request on request.id = activity.transaction_request_id
  join public.listings as listing on listing.id = request.listing_id
  join public.semester_campaigns as campaign on campaign.id = listing.campaign_id
  where request.status = 'completed'
    and request.completed_at between campaign.starts_at and campaign.ends_at
    and campaign.status in ('active', 'completed')
    and profile.verification_status = 'verified'
    and (select public.is_verified_student())
  group by listing.campaign_id, profile.id, profile.full_name
) as ranked;

create or replace view public.reuse_campus_savings_summary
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
join public.profiles as profile on profile.id = request.requester_id
where request.status = 'completed'
  and listing.mode in ('sale', 'donation', 'lending')
  and listing.original_price_minor is not null
  and listing.currency is not null
  and profile.verification_status = 'verified'
  and (select public.is_verified_student())
group by listing.currency;

grant insert (campaign_id) on public.listings to authenticated;
grant select on public.reuse_semester_summary, public.semester_campaign_summary,
  public.semester_campaign_items, public.semester_campaign_leaderboard,
  public.reuse_campus_savings_summary
  to authenticated;
revoke all on function public.validate_listing_campaign() from public, anon, authenticated;
revoke all on function public.notify_semester_campaign_students() from public, anon, authenticated;
