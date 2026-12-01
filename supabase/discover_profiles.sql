-- UnHolly: perfiles públicos para la pantalla Descubrir.
-- Ejecutar una vez en Supabase > SQL Editor.
-- Solo devuelve campos aprobados; nunca expone email ni birth_date.

create or replace function public.get_discoverable_profiles()
returns table (
  id uuid,
  display_name text,
  age integer,
  city text,
  bio text,
  avatar_path text,
  interests text[],
  intentions text[],
  dating_style text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.id,
    p.display_name,
    extract(year from pg_catalog.age(current_date, p.birth_date))::integer as age,
    p.city,
    p.bio,
    p.avatar_path,
    case
      when coalesce(pp.show_interests, false) then coalesce(pp.interests, '{}'::text[])
      else '{}'::text[]
    end as interests,
    case
      when coalesce(pp.show_intentions, false) then coalesce(pp.intentions, '{}'::text[])
      else '{}'::text[]
    end as intentions,
    case
      when coalesce(pp.show_intentions, false) then pp.dating_style
      else null
    end as dating_style
  from public.profiles as p
  left join public.profile_preferences as pp on pp.user_id = p.id
  where p.discoverable = true
    and p.id <> (select auth.uid())
    and (select auth.uid()) is not null
    and p.birth_date is not null
    and p.birth_date <= current_date - interval '18 years'
  order by p.updated_at desc;
$$;

revoke all on function public.get_discoverable_profiles() from public;
grant execute on function public.get_discoverable_profiles() to authenticated;
