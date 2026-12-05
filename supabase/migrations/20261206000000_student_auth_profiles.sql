alter table public.profiles
  add column full_name text,
  add column department text,
  add column program text,
  add column academic_year text,
  add column campus_info text,
  add column biography text,
  add column avatar_path text;

update public.profiles
set full_name = display_name
where full_name is null;

alter table public.profiles
  alter column full_name set not null,
  add constraint profiles_full_name_length check (char_length(btrim(full_name)) between 1 and 80),
  add constraint profiles_department_length check (department is null or char_length(department) <= 120),
  add constraint profiles_program_length check (program is null or char_length(program) <= 120),
  add constraint profiles_academic_year_length check (academic_year is null or char_length(academic_year) <= 40),
  add constraint profiles_campus_info_length check (campus_info is null or char_length(campus_info) <= 160),
  add constraint profiles_biography_length check (biography is null or char_length(biography) <= 500),
  add constraint profiles_avatar_path_shape check (
    avatar_path is null
    or avatar_path ~ '^[0-9a-f-]{36}/[a-zA-Z0-9-]+\.(jpg|png|webp)$'
  );

create index profiles_verification_status_idx on public.profiles (verification_status);
create index reuse_activity_profile_idx on public.reuse_activity (profile_id);
create index reviews_reviewee_created_idx on public.reviews (reviewee_id, created_at desc);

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
  next_full_name text;
  next_display_name text;
begin
  if tg_op = 'INSERT' and (
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), '') is null
    or nullif(btrim(new.raw_user_meta_data ->> 'department'), '') is null
    or nullif(btrim(new.raw_user_meta_data ->> 'program'), '') is null
    or nullif(btrim(new.raw_user_meta_data ->> 'academic_year'), '') is null
  ) then
    raise exception using
      errcode = '23514',
      message = 'Full name, department, program, and academic year are required for student registration.';
  end if;

  next_full_name := left(
    coalesce(
      nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
      'Student'
    ),
    80
  );
  next_display_name := left(next_full_name, 60);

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

  insert into public.profiles (
    id, display_name, full_name, department, program, academic_year, campus_info, biography,
    verification_status, verified_at
  )
  values (
    new.id,
    next_display_name,
    next_full_name,
    nullif(btrim(new.raw_user_meta_data ->> 'department'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'program'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'academic_year'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'campus_info'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'biography'), ''),
    next_status,
    next_verified_at
  )
  on conflict (id) do update set
    display_name = case
      when nullif(btrim(new.raw_user_meta_data ->> 'full_name'), '') is not null
        or nullif(btrim(new.raw_user_meta_data ->> 'display_name'), '') is not null
        then excluded.display_name
      else public.profiles.display_name
    end,
    full_name = case
      when nullif(btrim(new.raw_user_meta_data ->> 'full_name'), '') is not null
        or nullif(btrim(new.raw_user_meta_data ->> 'display_name'), '') is not null
        then excluded.full_name
      else public.profiles.full_name
    end,
    department = case when new.raw_user_meta_data ? 'department'
      then nullif(btrim(new.raw_user_meta_data ->> 'department'), '')
      else public.profiles.department end,
    program = case when new.raw_user_meta_data ? 'program'
      then nullif(btrim(new.raw_user_meta_data ->> 'program'), '')
      else public.profiles.program end,
    academic_year = case when new.raw_user_meta_data ? 'academic_year'
      then nullif(btrim(new.raw_user_meta_data ->> 'academic_year'), '')
      else public.profiles.academic_year end,
    campus_info = case when new.raw_user_meta_data ? 'campus_info'
      then nullif(btrim(new.raw_user_meta_data ->> 'campus_info'), '')
      else public.profiles.campus_info end,
    biography = case when new.raw_user_meta_data ? 'biography'
      then nullif(btrim(new.raw_user_meta_data ->> 'biography'), '')
      else public.profiles.biography end,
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

revoke all on function public.sync_profile_from_auth_user() from public, anon, authenticated;

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, full_name, department, program, academic_year, campus_info, biography, avatar_path)
  on public.profiles to authenticated;

create view public.student_public_profiles with (security_invoker = false) as
select
  profile.id,
  profile.full_name,
  profile.department,
  profile.program,
  profile.academic_year,
  profile.biography,
  profile.avatar_path,
  coalesce(activity.completed_transactions, 0)::integer as completed_transactions,
  coalesce(activity.completed_transactions, 0)::integer as reuse_score,
  ratings.average_rating,
  coalesce(ratings.review_count, 0)::integer as review_count
from public.profiles as profile
left join lateral (
  select count(*) as completed_transactions
  from public.reuse_activity as reuse
  where reuse.profile_id = profile.id
) as activity on true
left join lateral (
  select avg(review.rating)::numeric(3, 2) as average_rating, count(*) as review_count
  from public.reviews as review
  where review.reviewee_id = profile.id
) as ratings on true
where profile.verification_status = 'verified'
  and public.is_verified_student();

revoke all on public.student_public_profiles from public, anon;
grant select on public.student_public_profiles to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'profile-photos',
  'profile-photos',
  false,
  3145728,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy profile_photos_select_verified on storage.objects for select to authenticated
  using (
    bucket_id = 'profile-photos'
    and (select public.is_verified_student())
    and exists (
      select 1 from public.student_public_profiles
      where id::text = (storage.foldername(name))[1]
        and avatar_path = name
    )
  );

create policy profile_photos_insert_owner on storage.objects for insert to authenticated
  with check (
    bucket_id = 'profile-photos'
    and (select public.is_verified_student())
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and name ~ '^[0-9a-f-]{36}/[a-zA-Z0-9-]+\.(jpg|png|webp)$'
  );

create policy profile_photos_delete_owner on storage.objects for delete to authenticated
  using (
    bucket_id = 'profile-photos'
    and (select public.is_verified_student())
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
