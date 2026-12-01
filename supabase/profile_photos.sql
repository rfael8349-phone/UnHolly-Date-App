-- UnHolly: almacenamiento público controlado para fotos de perfil.
-- Ejecutar una sola vez en Supabase > SQL Editor.
-- Las imágenes son públicas por URL, pero solo cada usuario puede subir,
-- sustituir o borrar archivos dentro de su propia carpeta (su UUID).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-photos', 'profile-photos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "profile_photos_insert_own" on storage.objects;
create policy "profile_photos_insert_own"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'profile-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "profile_photos_update_own" on storage.objects;
create policy "profile_photos_update_own"
on storage.objects for update to authenticated
using (
  bucket_id = 'profile-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'profile-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "profile_photos_delete_own" on storage.objects;
create policy "profile_photos_delete_own"
on storage.objects for delete to authenticated
using (
  bucket_id = 'profile-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

-- Añade la ruta de la foto a los perfiles públicos.
drop function if exists public.get_discoverable_profiles();

create function public.get_discoverable_profiles()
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
