-- Sin Pistas: esquema, seguridad, reglas del juego y trivia de respaldo.
-- El navegador solo lee (RLS); toda escritura pasa por las RPC de este archivo.

-- ───────────── Tablas ─────────────

-- Biblioteca. Contiene las respuestas correctas: sin acceso desde el cliente.
-- questions: [{ question, correct, distractors[3], explanation, alerts[] }]
create table public.quizzes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users (id) on delete cascade,
  topic text not null,
  monster jsonb not null,
  questions jsonb not null check (jsonb_array_length(questions) between 3 and 10),
  is_fallback boolean not null default false,
  created_at timestamptz not null default now()
);
create index quizzes_created_at_idx on public.quizzes (created_at);
create index quizzes_owner_id_idx on public.quizzes (owner_id);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  host_id uuid not null references auth.users (id) on delete cascade,
  topic text not null,
  monster jsonb not null,
  status text not null default 'lobby' check (status in ('lobby', 'question', 'reveal', 'finished')),
  question_count int not null,
  seconds int not null check (seconds between 10 and 30),
  max_hearts int not null,
  current_index int not null default 0,
  question_started_at timestamptz,
  revealed_correct_index int,
  revealed_explanation text,
  reveal_event_id int not null default 0,
  monster_hp numeric(8, 4) not null default 100,
  created_at timestamptz not null default now()
);
create index rooms_host_id_idx on public.rooms (host_id);

create table public.room_questions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  idx int not null,
  text text not null,
  options text[] not null,
  participant_count int,
  correct_count int,
  unique (room_id, idx)
);

create table public.room_question_keys (
  question_id uuid primary key references public.room_questions (id) on delete cascade,
  correct_index int not null,
  explanation text not null,
  alerts jsonb not null default '[]'
);

create table public.players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 16),
  joined_at timestamptz not null default now(),
  score int not null default 0,
  hearts int not null,
  status text not null default 'active' check (status in ('active', 'out')),
  last_result text check (last_result in ('crit', 'hit', 'miss', 'timeout')),
  unique (room_id, user_id)
);
create index players_user_id_idx on public.players (user_id);

create table public.answers (
  question_id uuid not null references public.room_questions (id) on delete cascade,
  player_id uuid not null references public.players (id) on delete cascade,
  choice int not null check (choice between 0 and 3),
  answered_at timestamptz not null default clock_timestamp(),
  primary key (question_id, player_id)
);
create index answers_player_id_idx on public.answers (player_id);

-- ───────────── Seguridad ─────────────

alter table public.quizzes enable row level security;
alter table public.rooms enable row level security;
alter table public.room_questions enable row level security;
alter table public.room_question_keys enable row level security;
alter table public.players enable row level security;
alter table public.answers enable row level security;

revoke all on public.quizzes, public.rooms, public.room_questions,
  public.room_question_keys, public.players, public.answers from anon, authenticated;
grant select on public.rooms, public.room_questions, public.players to authenticated;
grant select, insert on public.quizzes to service_role;

create function public.is_room_member(p_room_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.players where room_id = p_room_id and user_id = (select auth.uid()))
      or exists (select 1 from public.rooms where id = p_room_id and host_id = (select auth.uid()));
$$;

create policy "miembros leen su sala" on public.rooms for select to authenticated
  using (public.is_room_member(id));

create policy "miembros leen jugadores" on public.players for select to authenticated
  using (public.is_room_member(room_id));

-- Nadie puede adelantar las preguntas futuras.
create policy "miembros leen hasta la pregunta actual" on public.room_questions for select to authenticated
  using (
    public.is_room_member(room_id)
    and exists (
      select 1 from public.rooms r
      where r.id = room_id and r.status <> 'lobby' and idx <= r.current_index
    )
  );

-- Solo rooms: publicar players generaría N² mensajes en cada revelación.
alter publication supabase_realtime add table public.rooms;

-- ───────────── RPC ─────────────

create function public.create_room_from_quiz(
  p_quiz_id uuid default null, -- null = trivia de respaldo
  p_question_count int default 5,
  p_seconds int default 20
)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_quiz public.quizzes;
  v_room_id uuid;
  v_code text;
  v_count int;
  v_idx int := 0;
  v_item jsonb;
  v_options text[];
  v_correct int;
  v_question_id uuid;
begin
  if v_uid is null then raise exception 'Necesitas una sesión'; end if;

  select * into v_quiz from public.quizzes q
  where (p_quiz_id is null and q.is_fallback)
     or (q.id = p_quiz_id and (q.owner_id = v_uid or q.is_fallback))
  limit 1;
  if not found then raise exception 'Trivia no encontrada'; end if;

  v_count := least(greatest(coalesce(p_question_count, 5), 3), jsonb_array_length(v_quiz.questions));

  -- Código sin caracteres ambiguos (0/O, 1/I/L); reintenta si ya existe.
  loop
    select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '')
    into v_code from generate_series(1, 6);

    insert into public.rooms (code, host_id, topic, monster, question_count, seconds, max_hearts)
    values (v_code, v_uid, v_quiz.topic, v_quiz.monster, v_count,
            least(greatest(coalesce(p_seconds, 20), 10), 30), ceil(v_count * 0.6)::int)
    on conflict (code) do nothing
    returning id into v_room_id;
    exit when v_room_id is not null;
  end loop;

  for v_item in
    select value from jsonb_array_elements(v_quiz.questions) order by random() limit v_count
  loop
    -- Se mezcla arrastrando la marca "es correcta", nunca buscando el texto.
    select array_agg(o.label order by o.position),
           array_position(array_agg(o.is_correct order by o.position), true) - 1
    into v_options, v_correct
    from (
      select s.label, s.is_correct, row_number() over (order by random()) as position
      from (
        select v_item ->> 'correct' as label, true as is_correct
        union all
        select d.value, false from jsonb_array_elements_text(v_item -> 'distractors') d
      ) s
    ) o;

    insert into public.room_questions (room_id, idx, text, options)
    values (v_room_id, v_idx, v_item ->> 'question', v_options)
    returning id into v_question_id;

    insert into public.room_question_keys (question_id, correct_index, explanation, alerts)
    values (v_question_id, v_correct, v_item ->> 'explanation', coalesce(v_item -> 'alerts', '[]'));

    v_idx := v_idx + 1;
  end loop;

  return v_code;
end;
$$;

-- Encuentra la sala por código para el host o un jugador que recarga la página.
create function public.find_my_room(p_code text)
returns uuid language sql stable security definer set search_path = '' as $$
  select r.id from public.rooms r
  where r.code = upper(trim(p_code)) and public.is_room_member(r.id);
$$;

create function public.join_room(p_code text, p_nickname text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_name text := trim(regexp_replace(coalesce(p_nickname, ''), '\s+', ' ', 'g'));
  v_room public.rooms;
begin
  select * into v_room from public.rooms where code = upper(trim(p_code)) and status <> 'finished';
  if v_uid is null or not found or char_length(v_name) not between 1 and 16 then
    raise exception 'No se pudo unir a la sala';
  end if;
  insert into public.players (room_id, user_id, nickname, hearts)
  values (v_room.id, v_uid, v_name, v_room.max_hearts)
  on conflict (room_id, user_id) do nothing;
  return v_room.id;
end;
$$;

create function public.start_game(p_room_id uuid)
returns void language sql security definer set search_path = '' as $$
  update public.rooms set status = 'question', current_index = 0, question_started_at = now()
  where id = p_room_id and host_id = auth.uid() and status = 'lobby'
    and exists (select 1 from public.players where room_id = p_room_id);
$$;

create function public.submit_answer(p_room_id uuid, p_index int, p_choice int)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms;
  v_player public.players;
begin
  -- El bloqueo compartido evita que una revelación simultánea pierda esta respuesta.
  select * into v_room from public.rooms where id = p_room_id for share;
  select * into v_player from public.players where room_id = p_room_id and user_id = auth.uid();

  if v_player.id is null or v_room.status <> 'question' or v_room.current_index <> p_index
     or v_player.status <> 'active' or v_player.joined_at > v_room.question_started_at
     or clock_timestamp() > v_room.question_started_at + make_interval(secs => v_room.seconds + 1) then
    raise exception 'La respuesta ya no se puede registrar';
  end if;

  insert into public.answers (question_id, player_id, choice)
  select q.id, v_player.id, p_choice from public.room_questions q
  where q.room_id = p_room_id and q.idx = p_index
  on conflict do nothing;
  return true;
end;
$$;

-- Estado agregado: cuántos respondieron y la hora del servidor (para el reloj).
create function public.get_room_status(p_room_id uuid)
returns json language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'now', clock_timestamp(),
    'participants', (select count(*) from public.players p
      where p.room_id = r.id and p.status = 'active' and p.joined_at <= r.question_started_at),
    'answers', (select count(*) from public.answers a
      join public.room_questions q on q.id = a.question_id
      where q.room_id = r.id and q.idx = r.current_index),
    'my_choice', (select a.choice from public.answers a
      join public.room_questions q on q.id = a.question_id
      join public.players p on p.id = a.player_id
      where q.room_id = r.id and q.idx = r.current_index and p.user_id = auth.uid())
  )
  from public.rooms r where r.id = p_room_id and public.is_room_member(r.id);
$$;

create function public.reveal_question(p_room_id uuid, p_index int)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms;
  v_question_id uuid;
  v_key public.room_question_keys;
  v_total int;
  v_answered int;
  v_correct int;
begin
  -- Espera las respuestas en curso y bloquea las nuevas hasta terminar.
  select * into v_room from public.rooms where id = p_room_id and host_id = auth.uid() for update;
  if not found or v_room.status <> 'question' or v_room.current_index <> p_index then return; end if;

  select q.id into v_question_id from public.room_questions q
  where q.room_id = p_room_id and q.idx = p_index;
  select * into v_key from public.room_question_keys where question_id = v_question_id;

  select count(*), count(a.player_id), count(*) filter (where a.choice = v_key.correct_index)
  into v_total, v_answered, v_correct
  from public.players p
  left join public.answers a on a.player_id = p.id and a.question_id = v_question_id
  where p.room_id = p_room_id and p.status = 'active' and p.joined_at <= v_room.question_started_at;

  -- Antes de tiempo solo se revela si ya respondieron todos.
  if v_answered < v_total
     and clock_timestamp() < v_room.question_started_at + make_interval(secs => v_room.seconds) then
    return;
  end if;

  with outcome as (
    select p.id, coalesce(a.choice = v_key.correct_index, false) as is_correct, a.choice is null as is_timeout,
      row_number() over (
        partition by coalesce(a.choice = v_key.correct_index, false) order by a.answered_at, p.id
      ) as place
    from public.players p
    left join public.answers a on a.player_id = p.id and a.question_id = v_question_id
    where p.room_id = p_room_id and p.status = 'active' and p.joined_at <= v_room.question_started_at
  )
  update public.players p set
    last_result = case when o.is_correct and o.place <= 3 then 'crit' when o.is_correct then 'hit'
                       when o.is_timeout then 'timeout' else 'miss' end,
    score = p.score + case when o.is_correct and o.place <= 3 then 150 when o.is_correct then 100 else 0 end,
    hearts = case when o.is_correct then p.hearts else greatest(0, p.hearts - 1) end,
    status = case when not o.is_correct and p.hearts <= 1 then 'out' else 'active' end
  from outcome o where o.id = p.id;

  update public.room_questions set participant_count = v_total, correct_count = v_correct
  where id = v_question_id;

  v_room.monster_hp := greatest(0, v_room.monster_hp
    - coalesce(100.0 * v_correct / nullif(v_total, 0), 0) / (0.70 * v_room.question_count));

  update public.rooms set
    status = 'reveal',
    revealed_correct_index = v_key.correct_index,
    revealed_explanation = v_key.explanation,
    monster_hp = case when v_room.monster_hp < 0.5 then 0 else v_room.monster_hp end,
    reveal_event_id = reveal_event_id + 1
  where id = p_room_id;
end;
$$;

create function public.next_question(p_room_id uuid, p_index int)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_is_last boolean;
begin
  update public.rooms set
    status = case when current_index + 1 >= question_count then 'finished' else 'question' end,
    current_index = least(current_index + 1, question_count - 1),
    question_started_at = now(),
    revealed_correct_index = null,
    revealed_explanation = null
  where id = p_room_id and host_id = auth.uid() and status = 'reveal' and current_index = p_index
  returning status = 'finished' into v_is_last;

  if v_is_last is false then
    update public.players set last_result = null where room_id = p_room_id;
  end if;
end;
$$;

-- Resumen final para todos los miembros. mine = resultado propio; nunca expone respuestas ajenas.
create function public.get_room_results(p_room_id uuid)
returns json language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object(
    'text', q.text,
    'correct', q.options[k.correct_index + 1],
    'explanation', k.explanation,
    'alerts', k.alerts,
    'accuracy', round(100.0 * q.correct_count / nullif(q.participant_count, 0)),
    'mine', (select a.choice = k.correct_index from public.answers a
      join public.players p on p.id = a.player_id
      where a.question_id = q.id and p.user_id = auth.uid())
  ) order by q.idx), '[]')
  from public.room_questions q
  join public.room_question_keys k on k.question_id = q.id
  join public.rooms r on r.id = q.room_id
  where q.room_id = p_room_id and r.status = 'finished' and public.is_room_member(r.id);
$$;

revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.is_room_member(uuid), public.create_room_from_quiz(uuid, int, int), public.find_my_room(text),
  public.join_room(text, text), public.start_game(uuid), public.submit_answer(uuid, int, int),
  public.get_room_status(uuid), public.reveal_question(uuid, int), public.next_question(uuid, int),
  public.get_room_results(uuid)
to authenticated;

-- ───────────── Trivia de respaldo ─────────────

insert into public.quizzes (topic, is_fallback, monster, questions) values (
  'Manta y Supabase (trivia de respaldo)', true,
  '{"name":"Rey Atún","taunt":"¡Nadie cruza mi mar!","palette":"violet"}',
  '[
    {"question":"¿Sobre qué base de datos está construido Supabase?","correct":"Postgres","distractors":["MongoDB","MariaDB","SQLite"],"explanation":"Cada proyecto de Supabase es una base Postgres completa."},
    {"question":"¿Qué hace Row Level Security?","correct":"Filtra filas según el usuario","distractors":["Cifra filas dentro del disco","Ordena filas según su fecha","Copia filas hacia otro servidor"],"explanation":"RLS decide qué filas puede ver o cambiar cada usuario."},
    {"question":"¿En qué provincia está Manta?","correct":"Manabí","distractors":["Guayas","El Oro","Azuay"],"explanation":"Manta es una ciudad portuaria de Manabí."},
    {"question":"¿Qué océano baña las playas de Manta?","correct":"Pacífico","distractors":["Atlántico","Índico","Ártico"],"explanation":"La costa de Ecuador da al océano Pacífico."},
    {"question":"¿Por qué pescado es famosa Manta?","correct":"Atún","distractors":["Trucha","Salmón","Bacalao"],"explanation":"A Manta se la conoce como la capital mundial del atún."},
    {"question":"¿Qué entorno ejecuta las Edge Functions de Supabase?","correct":"Deno","distractors":["Rails","Flask","Nginx"],"explanation":"Las Edge Functions son TypeScript sobre Deno."},
    {"question":"¿Qué comando SQL lee datos?","correct":"SELECT","distractors":["INSERT","UPDATE","DELETE"],"explanation":"SELECT consulta filas sin modificarlas."},
    {"question":"¿Cuál es la moneda oficial de Ecuador?","correct":"Dólar","distractors":["Sucre","Peso","Sol"],"explanation":"Ecuador adoptó el dólar en el año 2000."},
    {"question":"¿Qué significa JWT?","correct":"JSON Web Token","distractors":["Java Web Tool","JSON Wide Table","Joint Web Type"],"explanation":"Es el formato de token que identifica a cada usuario."},
    {"question":"¿Qué parte de Supabase avisa los cambios en vivo?","correct":"Realtime","distractors":["Storage","Vault","Studio"],"explanation":"Realtime envía los cambios por WebSocket."}
  ]'
);
