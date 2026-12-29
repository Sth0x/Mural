-- Mural: banco, permissões (RLS), convites e Storage
-- Execute uma vez no SQL Editor do Supabase.

create extension if not exists pgcrypto;

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_id uuid references auth.users(id) on delete cascade,
  editor_code text not null unique,
  viewer_code text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.participants (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  nickname text not null,
  color text not null,
  photo_path text,
  role text not null check (role in ('editor', 'viewer')),
  created_at timestamptz not null default now(),
  unique (room_id, user_id),
  unique (room_id, color)
);

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  author_id uuid not null references public.participants(id) on delete cascade,
  kind text not null check (kind in ('photo', 'text')),
  title text,
  body text,
  image_path text,
  has_checklist boolean not null default false,
  font_size int not null default 13,
  font_family text not null default 'sans',
  width numeric not null default 270,
  height numeric,
  x numeric not null default 0,
  y numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists items_room_idx on public.items(room_id);

create table if not exists public.checklist_tasks (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  room_id uuid not null references public.rooms(id) on delete cascade,
  label text not null,
  done_by uuid references public.participants(id) on delete set null,
  done_at timestamptz,
  proof_path text,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists checklist_item_idx on public.checklist_tasks(item_id);

create table if not exists public.replies (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items(id) on delete cascade,
  room_id uuid not null references public.rooms(id) on delete cascade,
  author_id uuid not null references public.participants(id) on delete cascade,
  body text,
  image_path text,
  created_at timestamptz not null default now(),
  check (nullif(trim(coalesce(body, '')), '') is not null or image_path is not null)
);
create index if not exists replies_item_idx on public.replies(item_id);

-- Validação no banco: limites, formato de cor/caminho e consistência entre salas
do $do$
begin
  alter table public.rooms alter column owner_id drop not null;
  alter table public.participants add column if not exists photo_path text;
  alter table public.items add column if not exists has_checklist boolean not null default false;
  alter table public.items add column if not exists font_size int not null default 13;
  alter table public.items add column if not exists font_family text not null default 'sans';
  if not exists (select 1 from pg_constraint where conname = 'items_font_size') then
    alter table public.items add constraint items_font_size check (font_size between 11 and 48);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'items_font_family') then
    alter table public.items add constraint items_font_family check (font_family in ('sans', 'serif', 'mono', 'rounded'));
  end if;
  alter table public.items add column if not exists width numeric not null default 270;
  alter table public.items add column if not exists height numeric;
  update public.items i set has_checklist = true
    where not i.has_checklist and exists (
      select 1 from public.checklist_tasks t where t.item_id = i.id
    );
  if not exists (select 1 from pg_constraint where conname = 'items_width') then
    alter table public.items add constraint items_width check (width between 180 and 1000);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'items_height') then
    alter table public.items add constraint items_height check (height is null or height between 140 and 1000);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'participants_photo_path') then
    alter table public.participants add constraint participants_photo_path
      check (photo_path is null or photo_path ~ '^[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}\.(webp|png|jpe?g|gif|avif)$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'rooms_name_len') then
    alter table public.rooms add constraint rooms_name_len check (char_length(trim(name)) between 1 and 60);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'participants_nickname_len') then
    alter table public.participants add constraint participants_nickname_len check (char_length(trim(nickname)) between 1 and 28);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'participants_color_hex') then
    alter table public.participants add constraint participants_color_hex check (color ~ '^#[0-9A-Fa-f]{6}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'participants_id_room_key') then
    alter table public.participants add constraint participants_id_room_key unique (id, room_id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'items_id_room_key') then
    alter table public.items add constraint items_id_room_key unique (id, room_id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'items_title_len') then
    alter table public.items add constraint items_title_len check (title is null or char_length(title) <= 120);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'items_body_len') then
    alter table public.items add constraint items_body_len check (body is null or char_length(body) <= 5000);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'items_coords') then
    alter table public.items add constraint items_coords check (abs(x) <= 100000 and abs(y) <= 100000);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'items_image_path') then
    alter table public.items add constraint items_image_path check (image_path is null or image_path ~ '^[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}\.(webp|png|jpe?g|gif|avif)$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'items_author_room_fk') then
    alter table public.items add constraint items_author_room_fk
      foreign key (author_id, room_id) references public.participants(id, room_id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'tasks_label_len') then
    alter table public.checklist_tasks add constraint tasks_label_len check (char_length(trim(label)) between 1 and 200);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'tasks_proof_path') then
    alter table public.checklist_tasks add constraint tasks_proof_path check (proof_path is null or proof_path ~ '^[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}\.(webp|png|jpe?g|gif|avif)$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'tasks_item_room_fk') then
    alter table public.checklist_tasks add constraint tasks_item_room_fk
      foreign key (item_id, room_id) references public.items(id, room_id) on delete cascade;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'tasks_done_by_room_fk') then
    alter table public.checklist_tasks add constraint tasks_done_by_room_fk
      foreign key (done_by, room_id) references public.participants(id, room_id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'replies_body_len') then
    alter table public.replies add constraint replies_body_len check (body is null or char_length(body) <= 300);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'replies_image_path') then
    alter table public.replies add constraint replies_image_path check (image_path is null or image_path ~ '^[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}\.(webp|png|jpe?g|gif|avif)$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'replies_item_room_fk') then
    alter table public.replies add constraint replies_item_room_fk
      foreign key (item_id, room_id) references public.items(id, room_id) on delete cascade;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'replies_author_room_fk') then
    alter table public.replies add constraint replies_author_room_fk
      foreign key (author_id, room_id) references public.participants(id, room_id);
  end if;
end $do$;

create table if not exists public.rate_limits (
  user_id uuid not null,
  action text not null,
  ts timestamptz not null default now()
);
create index if not exists rate_limits_lookup on public.rate_limits(user_id, action, ts);
alter table public.rate_limits enable row level security;

-- Helpers SECURITY DEFINER (evitam recursão de RLS)
create or replace function public.my_pid(p_room uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.participants where room_id = p_room and user_id = auth.uid() limit 1;
$$;

create or replace function public.is_room_member(p_room uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.participants where room_id = p_room and user_id = auth.uid());
$$;

create or replace function public.is_room_editor(p_room uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.participants p join public.rooms r on r.id = p.room_id
    where p.room_id = p_room and p.user_id = auth.uid()
      and (p.role = 'editor' or r.owner_id = auth.uid())
  );
$$;

-- No mural único, todos os editores são co-donos do quadro
create or replace function public.is_room_owner(p_room uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_room_editor(p_room);
$$;

create or replace function public.is_item_author(p_item uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.items i where i.id = p_item and i.author_id = public.my_pid(i.room_id));
$$;

create or replace function public.hsl_to_hex(p_h numeric, p_s numeric, p_l numeric) returns text
language plpgsql immutable as $$
declare
  c numeric := p_s / 100 * (1 - abs(2 * p_l / 100 - 1));
  x numeric := c * (1 - abs(mod(p_h / 60, 2) - 1));
  m numeric := p_l / 100 - c / 2;
  r numeric; g numeric; b numeric;
begin
  if p_h < 60 then r := c; g := x; b := 0;
  elsif p_h < 120 then r := x; g := c; b := 0;
  elsif p_h < 180 then r := 0; g := c; b := x;
  elsif p_h < 240 then r := 0; g := x; b := c;
  elsif p_h < 300 then r := x; g := 0; b := c;
  else r := c; g := 0; b := x;
  end if;
  return '#' || lpad(to_hex(round((r + m) * 255)::int), 2, '0')
             || lpad(to_hex(round((g + m) * 255)::int), 2, '0')
             || lpad(to_hex(round((b + m) * 255)::int), 2, '0');
end $$;

create or replace function public.next_color(p_room uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_palette text[] := array[
    '#3B82F6','#E07A5F','#2A9D8F','#E9B44C','#8E6CCF','#D96B9A',
    '#5C9E47','#C97B3E','#4F9EC4','#C25E5E','#84933F','#6C7BE0',
    '#B565A7','#3E8E7E','#D18A3B','#7C6BD1'
  ];
  v_color text;
  v_i int;
begin
  for v_i in 1..array_length(v_palette, 1) loop
    if not exists (select 1 from public.participants where room_id = p_room and color = v_palette[v_i]) then
      return v_palette[v_i];
    end if;
  end loop;
  v_i := 0;
  loop
    v_color := public.hsl_to_hex(mod(v_i * 137.508, 360), 56, 50);
    exit when not exists (select 1 from public.participants where room_id = p_room and color = v_color);
    v_i := v_i + 1;
  end loop;
  return v_color;
end $$;

create or replace function public.new_code() returns text
language sql volatile as $$
  select upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
$$;

create or replace function public.create_room(p_name text, p_nickname text)
returns table (id uuid, name text, editor_code text, viewer_code text, participant_id uuid, color text)
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_room public.rooms%rowtype;
  v_pid uuid;
  v_ec text;
  v_vc text;
  v_nick text := left(trim(coalesce(nullif(trim(p_nickname), ''), 'Convidado')), 28);
begin
  if v_uid is null then raise exception 'Sessão anônima necessária'; end if;
  delete from public.rate_limits where user_id = v_uid and ts < now() - interval '1 hour';
  if (select count(*) from public.rate_limits where user_id = v_uid and action = 'create' and ts > now() - interval '1 hour') >= 10 then
    raise exception 'Muitas salas criadas. Tente novamente mais tarde.';
  end if;
  insert into public.rate_limits (user_id, action) values (v_uid, 'create');
  loop
    v_ec := public.new_code(); v_vc := public.new_code();
    exit when v_ec <> v_vc and not exists (
      select 1 from public.rooms r
      where r.editor_code in (v_ec, v_vc) or r.viewer_code in (v_ec, v_vc)
    );
  end loop;
  insert into public.rooms (name, owner_id, editor_code, viewer_code)
  values (left(trim(coalesce(nullif(trim(p_name), ''), 'Sem nome')), 60), v_uid, v_ec, v_vc)
  returning * into v_room;
  insert into public.participants as p (room_id, user_id, nickname, color, role)
  values (v_room.id, v_uid, v_nick, '#3B82F6', 'editor')
  returning p.id into v_pid;
  return query select v_room.id, v_room.name, v_room.editor_code, v_room.viewer_code, v_pid, '#3B82F6';
end $$;

create or replace function public.join_room(p_code text, p_nickname text)
returns table (room_id uuid, room_name text, role text, participant_id uuid, color text, editor_code text, viewer_code text)
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(trim(coalesce(p_code, '')));
  v_room public.rooms%rowtype;
  v_p public.participants%rowtype;
  v_role text;
  v_found boolean;
  v_nick text := left(trim(coalesce(nullif(trim(p_nickname), ''), 'Convidado')), 28);
begin
  if v_uid is null then raise exception 'Sessão anônima necessária'; end if;
  delete from public.rate_limits where user_id = v_uid and ts < now() - interval '1 hour';
  if (select count(*) from public.rate_limits where user_id = v_uid and action = 'join' and ts > now() - interval '1 minute') >= 20 then
    raise exception 'Muitas tentativas de entrada. Aguarde um momento.';
  end if;
  insert into public.rate_limits (user_id, action) values (v_uid, 'join');
  select * into v_room from public.rooms r where r.editor_code = v_code or r.viewer_code = v_code;
  if not found then raise exception 'Convite não encontrado. Confira o código ou link.'; end if;
  select * into v_p from public.participants p where p.room_id = v_room.id and p.user_id = v_uid;
  v_found := found;
  if v_room.owner_id = v_uid then v_role := 'editor';
  elsif v_found then v_role := v_p.role;
  elsif v_room.editor_code = v_code then v_role := 'editor';
  else v_role := 'viewer';
  end if;
  if v_found then
    update public.participants set nickname = v_nick, role = v_role where id = v_p.id returning * into v_p;
  else
    insert into public.participants (room_id, user_id, nickname, color, role)
    values (v_room.id, v_uid, v_nick, public.next_color(v_room.id), v_role)
    returning * into v_p;
  end if;
  return query select v_room.id, v_room.name, v_role, v_p.id, v_p.color,
    case when v_role = 'editor' then v_room.editor_code else null end,
    v_room.viewer_code;
end $$;

-- Mover item: qualquer editor pode arrastar, sem liberar edição de conteúdo
create or replace function public.move_item(p_item uuid, p_x numeric, p_y numeric)
returns void language plpgsql security definer set search_path = public as $$
declare v_room uuid;
begin
  select room_id into v_room from public.items where id = p_item;
  if not found then raise exception 'Item não encontrado'; end if;
  if not public.is_room_editor(v_room) then raise exception 'Sem permissão para mover itens'; end if;
  update public.items set x = p_x, y = p_y, updated_at = now() where id = p_item;
end $$;

-- Mural único + senha mestre (hash bcrypt; nunca enviada ao navegador)
create table if not exists public.site_settings (
  id boolean primary key default true check (id),
  room_id uuid not null references public.rooms(id) on delete cascade,
  master_hash text not null,
  updated_at timestamptz not null default now()
);
create table if not exists public.site_access (
  user_id uuid primary key references auth.users(id) on delete cascade,
  unlocked_at timestamptz not null default now()
);
alter table public.site_settings enable row level security;
alter table public.site_access enable row level security;

-- Rodar UMA VEZ no SQL Editor: select public.set_master_password('sua senha');
create or replace function public.set_master_password(p_password text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare v_room uuid;
begin
  if p_password is null or char_length(p_password) < 8 then
    raise exception 'A senha mestre precisa ter pelo menos 8 caracteres';
  end if;
  select id into v_room from public.rooms where name = 'Mural' order by created_at limit 1;
  if not found then
    insert into public.rooms (name, editor_code, viewer_code)
    values ('Mural', public.new_code(), public.new_code()) returning id into v_room;
  end if;
  insert into public.site_settings (id, room_id, master_hash)
  values (true, v_room, crypt(p_password, gen_salt('bf', 10)))
  on conflict (id) do update set master_hash = excluded.master_hash,
    room_id = excluded.room_id, updated_at = now();
end $$;
revoke all on function public.set_master_password(text) from public, anon, authenticated;

create or replace function public.unlock_site(p_password text)
returns boolean language plpgsql security definer set search_path = public, extensions as $$
declare v_uid uuid := auth.uid(); v_hash text;
begin
  if v_uid is null then raise exception 'Sessão anônima necessária'; end if;
  delete from public.rate_limits where ts < now() - interval '1 hour';
  if (select count(*) from public.rate_limits where action = 'unlock' and ts > now() - interval '1 minute') >= 60 then
    raise exception 'Muitas tentativas no site. Aguarde um minuto.';
  end if;
  if (select count(*) from public.rate_limits where user_id = v_uid and action = 'unlock' and ts > now() - interval '1 minute') >= 10 then
    raise exception 'Muitas tentativas. Aguarde um minuto.';
  end if;
  insert into public.rate_limits (user_id, action) values (v_uid, 'unlock');
  select master_hash into v_hash from public.site_settings where id = true;
  if v_hash is null then raise exception 'Defina a senha mestre no Supabase antes de entrar'; end if;
  if p_password is null or crypt(p_password, v_hash) <> v_hash then return false; end if;
  insert into public.site_access (user_id, unlocked_at) values (v_uid, now())
  on conflict (user_id) do update set unlocked_at = now();
  return true;
end $$;

create or replace function public.join_board(p_nickname text, p_photo_path text default null)
returns table (room_id uuid, room_name text, participant_id uuid, nickname text, color text, photo_path text)
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_room public.rooms%rowtype;
  v_p public.participants%rowtype;
  v_nick text := left(trim(coalesce(nullif(trim(p_nickname), ''), 'Amigo')), 28);
begin
  if v_uid is null then raise exception 'Sessão anônima necessária'; end if;
  if not exists (select 1 from public.site_access where user_id = v_uid and unlocked_at > now() - interval '30 days')
     and not public.is_room_editor((select s.room_id from public.site_settings s where s.id = true)) then
    raise exception 'Digite a senha mestre para entrar';
  end if;
  select r.* into v_room from public.rooms r
    join public.site_settings s on s.room_id = r.id where s.id = true;
  if not found then raise exception 'Mural não configurado'; end if;
  select p.* into v_p from public.participants p where p.room_id = v_room.id and p.user_id = v_uid;
  if found then
    update public.participants
      set nickname = v_nick,
          photo_path = case when p_photo_path is null then v_p.photo_path else nullif(p_photo_path, '') end
      where id = v_p.id returning * into v_p;
  else
    insert into public.participants (room_id, user_id, nickname, color, photo_path, role)
    values (v_room.id, v_uid, v_nick, public.next_color(v_room.id), nullif(p_photo_path, ''), 'editor')
    returning * into v_p;
  end if;
  insert into public.site_access (user_id, unlocked_at) values (v_uid, now())
  on conflict (user_id) do update set unlocked_at = now();
  return query select v_room.id, v_room.name, v_p.id, v_p.nickname, v_p.color, v_p.photo_path;
end $$;

create or replace function public.get_board_session()
returns table (room_id uuid, room_name text, participant_id uuid, nickname text, color text, photo_path text, unlocked boolean)
language sql stable security definer set search_path = public as $$
  select r.id, r.name, p.id, p.nickname, p.color, p.photo_path,
    exists (select 1 from public.site_access s
            where s.user_id = auth.uid() and s.unlocked_at > now() - interval '30 days')
  from public.site_settings c
  join public.rooms r on r.id = c.room_id
  left join public.participants p on p.room_id = r.id and p.user_id = auth.uid()
  where c.id = true;
$$;

grant usage on schema public to anon, authenticated;
-- editor_code não é legível por membros: só create_room/join_room o retornam (SECURITY DEFINER)
revoke all on public.rooms, public.participants, public.rate_limits,
  public.site_settings, public.site_access from anon, authenticated;
grant select (id, name, owner_id, viewer_code, created_at) on public.rooms to anon, authenticated;
grant select on public.site_access to anon, authenticated;
grant select on public.participants to anon, authenticated;
grant select, insert, update, delete on public.items, public.checklist_tasks, public.replies to anon, authenticated;
revoke execute on function public.hsl_to_hex(numeric, numeric, numeric),
  public.next_color(uuid), public.new_code(), public.set_master_password(text)
  from public, anon, authenticated;
grant execute on function public.my_pid(uuid), public.is_room_member(uuid),
  public.is_room_editor(uuid), public.is_room_owner(uuid), public.is_item_author(uuid),
  public.move_item(uuid, numeric, numeric),
  public.unlock_site(text), public.join_board(text, text), public.get_board_session()
  to anon, authenticated;
revoke execute on function public.create_room(text, text), public.join_room(text, text) from anon, authenticated;

alter table public.rooms enable row level security;
alter table public.participants enable row level security;
alter table public.items enable row level security;
alter table public.checklist_tasks enable row level security;
alter table public.replies enable row level security;

-- Re-executável: remove políticas antes de recriar
do $do$
declare p text; t text;
begin
  foreach p in array array[
    'rooms_read','rooms_update','rooms_delete','participants_read',
    'items_read','items_insert','items_update','items_delete',
    'tasks_read','tasks_insert','tasks_update','tasks_delete',
    'replies_read','replies_insert','replies_delete','site_access_self'
  ] loop
    t := case
      when p like 'rooms_%' then 'rooms'
      when p like 'participants_%' then 'participants'
      when p like 'items_%' then 'items'
      when p like 'tasks_%' then 'checklist_tasks'
      when p like 'site_access_%' then 'site_access'
      else 'replies' end;
    execute format('drop policy if exists %I on public.%I', p, t);
  end loop;
  foreach p in array array['mural_files_read','mural_files_upload','mural_files_delete'] loop
    execute format('drop policy if exists %I on storage.objects', p);
  end loop;
end $do$;

-- rooms
create policy "rooms_read" on public.rooms for select to anon, authenticated
  using (public.is_room_member(id) or owner_id = auth.uid());
create policy "rooms_update" on public.rooms for update to anon, authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "rooms_delete" on public.rooms for delete to anon, authenticated
  using (owner_id = auth.uid());

create policy "site_access_self" on public.site_access for select to anon, authenticated
  using (user_id = auth.uid());

-- participants: escrita apenas via RPC join_board
create policy "participants_read" on public.participants for select to anon, authenticated
  using (public.is_room_member(room_id) or exists (
    select 1 from public.rooms r where r.id = room_id and r.owner_id = auth.uid()
  ));

-- items
create policy "items_read" on public.items for select to anon, authenticated
  using (public.is_room_member(room_id));
create policy "items_insert" on public.items for insert to anon, authenticated
  with check (public.is_room_editor(room_id) and author_id = public.my_pid(room_id));
create policy "items_update" on public.items for update to anon, authenticated
  using (public.is_room_editor(room_id) and (author_id = public.my_pid(room_id) or public.is_room_owner(room_id)))
  with check (public.is_room_editor(room_id) and (author_id = public.my_pid(room_id) or public.is_room_owner(room_id)));
create policy "items_delete" on public.items for delete to anon, authenticated
  using (public.is_room_editor(room_id) and (author_id = public.my_pid(room_id) or public.is_room_owner(room_id)));

-- checklist_tasks
create policy "tasks_read" on public.checklist_tasks for select to anon, authenticated
  using (public.is_room_member(room_id));
create policy "tasks_insert" on public.checklist_tasks for insert to anon, authenticated
  with check (public.is_room_editor(room_id) and (done_by is null or done_by = public.my_pid(room_id)));
create policy "tasks_update" on public.checklist_tasks for update to anon, authenticated
  using (public.is_room_editor(room_id) and (done_by is null or done_by = public.my_pid(room_id) or public.is_room_owner(room_id)))
  with check (public.is_room_editor(room_id) and (done_by is null or done_by = public.my_pid(room_id) or public.is_room_owner(room_id)));
create policy "tasks_delete" on public.checklist_tasks for delete to anon, authenticated
  using (public.is_room_editor(room_id) and (public.is_item_author(item_id) or public.is_room_owner(room_id)));

-- replies
create policy "replies_read" on public.replies for select to anon, authenticated
  using (public.is_room_member(room_id));
create policy "replies_insert" on public.replies for insert to anon, authenticated
  with check (public.is_room_editor(room_id) and author_id = public.my_pid(room_id));
create policy "replies_delete" on public.replies for delete to anon, authenticated
  using (public.is_room_editor(room_id) and (author_id = public.my_pid(room_id) or public.is_room_owner(room_id)));

-- Storage privado: <room_id>/<arquivo>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mural-files', 'mural-files', false, 5242880,
  array['image/webp', 'image/png', 'image/jpeg', 'image/gif', 'image/avif'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.path_room(p_name text) returns uuid
language sql stable security definer set search_path = public as $$
  select case when split_part(p_name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then split_part(p_name, '/', 1)::uuid else null end;
$$;
grant execute on function public.path_room(text) to anon, authenticated;

create policy "mural_files_read" on storage.objects for select to anon, authenticated
  using (bucket_id = 'mural-files' and public.is_room_member(public.path_room(name)));
create policy "mural_files_upload" on storage.objects for insert to anon, authenticated
  with check (
    bucket_id = 'mural-files'
    and name ~ '^[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}\.(webp|png|jpe?g|gif|avif)$'
    and public.is_room_editor(public.path_room(name))
  );
create policy "mural_files_delete" on storage.objects for delete to anon, authenticated
  using (bucket_id = 'mural-files' and public.is_room_editor(public.path_room(name)));

-- Realtime
do $do$
declare t text;
begin
  foreach t in array array['rooms','participants','items','checklist_tasks','replies'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $do$;
