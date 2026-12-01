-- UnHolly: Matches reales y conversaciones creadas automáticamente.
-- Ejecutar una sola vez en Supabase > SQL Editor.

-- Cada Match tiene una conversación persistente asociada.
alter table public.conversations
  add column if not exists match_id uuid references public.matches(id) on delete cascade;

create unique index if not exists conversations_match_id_unique
  on public.conversations(match_id)
  where match_id is not null;

-- Un Match solo puede ser leído por sus dos participantes.
drop policy if exists "matches_select_participant" on public.matches;
create policy "matches_select_participant"
  on public.matches for select to authenticated
  using (auth.uid() = user_one or auth.uid() = user_two);

-- Al recibir el segundo like, crear Match, conversación y miembros.
create or replace function public.create_match_on_mutual_like()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_one uuid;
  v_user_two uuid;
  v_match_id uuid;
  v_conversation_id uuid;
begin
  if exists (
    select 1
    from public.likes l
    where l.sender_id = new.receiver_id
      and l.receiver_id = new.sender_id
  ) then
    v_user_one := least(new.sender_id, new.receiver_id);
    v_user_two := greatest(new.sender_id, new.receiver_id);

    insert into public.matches (user_one, user_two)
    values (v_user_one, v_user_two)
    on conflict (user_one, user_two) do update
      set user_one = excluded.user_one
    returning id into v_match_id;

    insert into public.conversations (match_id)
    values (v_match_id)
    on conflict (match_id) where match_id is not null do nothing
    returning id into v_conversation_id;

    if v_conversation_id is null then
      select c.id into v_conversation_id
      from public.conversations c
      where c.match_id = v_match_id;
    end if;

    insert into public.conversation_members (conversation_id, user_id)
    values (v_conversation_id, v_user_one), (v_conversation_id, v_user_two)
    on conflict (conversation_id, user_id) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists likes_create_mutual_match on public.likes;
create trigger likes_create_mutual_match
after insert on public.likes
for each row execute function public.create_match_on_mutual_like();

-- Recupera también los likes mutuos que ya existían antes de instalar el trigger.
insert into public.matches (user_one, user_two)
select distinct l.sender_id, l.receiver_id
from public.likes l
join public.likes reciprocal
  on reciprocal.sender_id = l.receiver_id
 and reciprocal.receiver_id = l.sender_id
where l.sender_id < l.receiver_id
on conflict (user_one, user_two) do nothing;

insert into public.conversations (match_id)
select m.id
from public.matches m
where not exists (
  select 1 from public.conversations c where c.match_id = m.id
)
on conflict (match_id) where match_id is not null do nothing;

insert into public.conversation_members (conversation_id, user_id)
select c.id, participant.user_id
from public.conversations c
join public.matches m on m.id = c.match_id
cross join lateral (values (m.user_one), (m.user_two)) as participant(user_id)
where c.match_id is not null
on conflict (conversation_id, user_id) do nothing;

-- Devuelve solo los Matches del usuario autenticado y los datos públicos
-- mínimos de la otra persona. No devuelve correo ni fecha de nacimiento.
create or replace function public.get_my_matches()
returns table (
  match_id uuid,
  conversation_id uuid,
  other_user_id uuid,
  display_name text,
  age integer,
  city text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    m.id,
    c.id,
    p.id,
    p.display_name,
    case
      when p.birth_date is not null
      then extract(year from pg_catalog.age(current_date, p.birth_date))::integer
      else null
    end,
    p.city
  from public.matches m
  join public.conversations c on c.match_id = m.id
  join public.profiles p
    on p.id = case when m.user_one = (select auth.uid()) then m.user_two else m.user_one end
  where (select auth.uid()) is not null
    and ((m.user_one = (select auth.uid())) or (m.user_two = (select auth.uid())))
  order by m.created_at desc;
$$;

revoke all on function public.get_my_matches() from public;
grant execute on function public.get_my_matches() to authenticated;
