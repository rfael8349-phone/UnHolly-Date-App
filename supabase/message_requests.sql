-- UnHolly: solicitudes de conversación sin Match previo.
-- Ejecutar en Supabase > SQL Editor > New query.

create table if not exists public.message_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  initial_message text not null,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'rejected')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  constraint message_requests_not_self check (sender_id <> recipient_id),
  constraint message_requests_message_length check (
    char_length(btrim(initial_message)) between 1 and 500
  )
);

create index if not exists message_requests_recipient_status_created
  on public.message_requests(recipient_id, status, created_at desc);
create index if not exists message_requests_sender_created
  on public.message_requests(sender_id, created_at desc);

create unique index if not exists message_requests_one_pending_pair
  on public.message_requests(sender_id, recipient_id)
  where status = 'pending';

alter table public.message_requests enable row level security;

drop policy if exists message_requests_select_participant on public.message_requests;
create policy message_requests_select_participant
  on public.message_requests for select to authenticated
  using (auth.uid() = sender_id or auth.uid() = recipient_id);

revoke all on public.message_requests from anon, authenticated;
grant select on public.message_requests to authenticated;

create or replace function public.send_message_request(
  p_recipient_id uuid,
  p_initial_message text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sender_id uuid := auth.uid();
  v_request_id uuid;
begin
  if v_sender_id is null then
    raise exception 'Debes iniciar sesión.';
  end if;
  if p_recipient_id is null or p_recipient_id = v_sender_id then
    raise exception 'Destinatario no válido.';
  end if;
  if p_initial_message is null
     or char_length(btrim(p_initial_message)) not between 1 and 500 then
    raise exception 'El mensaje debe tener entre 1 y 500 caracteres.';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = p_recipient_id
      and p.discoverable = true
      and p.birth_date is not null
      and p.birth_date <= current_date - interval '18 years'
  ) then
    raise exception 'Este perfil no está disponible para recibir solicitudes.';
  end if;

  if exists (
    select 1 from public.matches m
    where (m.user_one = least(v_sender_id, p_recipient_id)
       and m.user_two = greatest(v_sender_id, p_recipient_id))
  ) then
    raise exception 'Ya tenéis un Match. Puedes escribir desde Chats.';
  end if;

  insert into public.message_requests(sender_id, recipient_id, initial_message)
  values (v_sender_id, p_recipient_id, btrim(p_initial_message))
  returning id into v_request_id;

  return v_request_id;
exception
  when unique_violation then
    raise exception 'Ya tienes una solicitud pendiente para esta persona.';
end;
$$;

create or replace function public.get_my_message_requests()
returns table (
  request_id uuid,
  sender_id uuid,
  recipient_id uuid,
  sender_name text,
  recipient_name text,
  initial_message text,
  status text,
  created_at timestamptz,
  direction text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    r.id,
    r.sender_id,
    r.recipient_id,
    sender.display_name,
    recipient.display_name,
    r.initial_message,
    r.status,
    r.created_at,
    case when r.recipient_id = (select auth.uid()) then 'received' else 'sent' end
  from public.message_requests r
  join public.profiles sender on sender.id = r.sender_id
  join public.profiles recipient on recipient.id = r.recipient_id
  where (select auth.uid()) is not null
    and ((r.sender_id = (select auth.uid())) or (r.recipient_id = (select auth.uid())))
  order by r.created_at desc
  limit 100;
$$;

create or replace function public.respond_to_message_request(
  p_request_id uuid,
  p_accept boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_request public.message_requests%rowtype;
  v_user_one uuid;
  v_user_two uuid;
  v_match_id uuid;
  v_conversation_id uuid;
begin
  if v_user_id is null then
    raise exception 'Debes iniciar sesión.';
  end if;

  select * into v_request
  from public.message_requests
  where id = p_request_id
  for update;

  if not found or v_request.recipient_id <> v_user_id then
    raise exception 'Solicitud no encontrada.';
  end if;
  if v_request.status <> 'pending' then
    raise exception 'Esta solicitud ya fue respondida.';
  end if;

  if not p_accept then
    update public.message_requests
    set status = 'rejected', responded_at = now()
    where id = p_request_id;
    return null;
  end if;

  v_user_one := least(v_request.sender_id, v_request.recipient_id);
  v_user_two := greatest(v_request.sender_id, v_request.recipient_id);

  insert into public.matches(user_one, user_two)
  values (v_user_one, v_user_two)
  on conflict (user_one, user_two) do update
    set user_one = excluded.user_one
  returning id into v_match_id;

  insert into public.conversations(match_id)
  values (v_match_id)
  on conflict (match_id) where match_id is not null do nothing
  returning id into v_conversation_id;

  if v_conversation_id is null then
    select c.id into v_conversation_id
    from public.conversations c
    where c.match_id = v_match_id;
  end if;

  insert into public.conversation_members(conversation_id, user_id)
  values (v_conversation_id, v_user_one), (v_conversation_id, v_user_two)
  on conflict (conversation_id, user_id) do nothing;

  update public.message_requests
  set status = 'accepted', responded_at = now()
  where id = p_request_id;

  return v_match_id;
end;
$$;

revoke all on function public.send_message_request(uuid, text) from public;
revoke all on function public.get_my_message_requests() from public;
revoke all on function public.respond_to_message_request(uuid, boolean) from public;
grant execute on function public.send_message_request(uuid, text) to authenticated;
grant execute on function public.get_my_message_requests() to authenticated;
grant execute on function public.respond_to_message_request(uuid, boolean) to authenticated;
