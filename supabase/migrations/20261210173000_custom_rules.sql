-- Reglas personalizables, comodines y correcciones de la auditoría de Codex.

-- ───────────── Columnas ─────────────

alter table public.rooms
  add column error_cost int not null default 1 check (error_cost between 0 and 3),
  add column timeout_cost int not null default 1 check (timeout_cost between 0 and 3),
  add column eliminates boolean not null default true,
  add column fast_slots int not null default 3 check (fast_slots in (0, 1, 3, 5)),
  add column wildcard_threshold int check (wildcard_threshold >= 2), -- null = sin comodín
  add column ko_mode text not null default 'honor' check (ko_mode in ('honor', 'watch'));

alter table public.players
  add column fast_count int not null default 0,
  add column wildcards int not null default 0 check (wildcards between 0 and 1),
  drop constraint players_last_result_check,
  add constraint players_last_result_check
    check (last_result in ('crit', 'hit', 'miss', 'timeout', 'wildcard'));

alter table public.answers
  add column used_wildcard boolean not null default false,
  alter column choice drop not null,
  add constraint answers_choice_or_wildcard check (used_wildcard = (choice is null));

-- Registro de llamadas a la IA: limita el gasto aunque falle la generación.
create table public.ai_usage (
  id bigint generated always as identity primary key,
  owner_id uuid not null,
  created_at timestamptz not null default now()
);
create index ai_usage_created_at_idx on public.ai_usage (created_at);
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;

-- ───────────── Límite de gasto ─────────────

-- Reserva una generación de forma atómica. Solo la llama la Edge Function.
create function public.reserve_ai_generation(p_owner_id uuid, p_user_limit int, p_total_limit int)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_mine int;
  v_total int;
begin
  perform pg_advisory_xact_lock(hashtext('ai_usage'));
  select count(*) filter (where owner_id = p_owner_id), count(*) into v_mine, v_total
  from public.ai_usage where created_at > now() - interval '1 hour';
  if v_mine >= p_user_limit or v_total >= p_total_limit then return false; end if;
  insert into public.ai_usage (owner_id) values (p_owner_id);
  return true;
end;
$$;
revoke execute on function public.reserve_ai_generation(uuid, int, int) from public, anon, authenticated;
grant execute on function public.reserve_ai_generation(uuid, int, int) to service_role;

-- ───────────── Sala y reglas ─────────────

-- Valores automáticos según la cantidad real de preguntas, antes de guardar la sala.
create function public.set_room_defaults()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.wildcard_threshold := greatest(2, ceil(new.question_count / 2.0)::int);
  return new;
end;
$$;
revoke execute on function public.set_room_defaults() from public, anon, authenticated;
create trigger set_room_defaults before insert on public.rooms
  for each row execute function public.set_room_defaults();

create function public.update_settings(
  p_room_id uuid,
  p_seconds int,
  p_hearts int,
  p_error_cost int,
  p_timeout_cost int,
  p_eliminates boolean,
  p_fast_slots int,
  p_wildcard_threshold int,
  p_ko_mode text
)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms;
begin
  select * into v_room from public.rooms
  where id = p_room_id and host_id = auth.uid() and status = 'lobby' for update;
  if not found then raise exception 'Las reglas ya no se pueden cambiar'; end if;

  if coalesce(p_seconds not in (10, 15, 20, 30), true)
     or coalesce(p_hearts not between 1 and v_room.question_count, true)
     or p_wildcard_threshold not between 2 and greatest(2, v_room.question_count - 1) then
    raise exception 'Reglas no válidas';
  end if;

  update public.rooms set
    seconds = p_seconds, max_hearts = p_hearts, error_cost = p_error_cost, timeout_cost = p_timeout_cost,
    eliminates = p_eliminates, fast_slots = p_fast_slots, ko_mode = p_ko_mode,
    -- Sin rápidos no hay forma de ganar comodines.
    wildcard_threshold = case when p_fast_slots > 0 then p_wildcard_threshold end
  where id = p_room_id;
  update public.players set hearts = p_hearts where room_id = p_room_id;
end;
$$;

create or replace function public.join_room(p_code text, p_nickname text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_name text := trim(regexp_replace(coalesce(p_nickname, ''), '\s+', ' ', 'g'));
  v_room public.rooms;
begin
  -- El bloqueo evita colarse mientras el anfitrión convierte la sala en práctica o cambia las reglas.
  select * into v_room from public.rooms
  where code = upper(trim(p_code)) and status <> 'finished' and not is_solo for share;
  if v_uid is null or not found or char_length(v_name) not between 1 and 16 then
    raise exception 'No se pudo unir a la sala';
  end if;
  insert into public.players (room_id, user_id, nickname, hearts)
  values (v_room.id, v_uid, v_name, v_room.max_hearts)
  on conflict (room_id, user_id) do nothing;
  return v_room.id;
end;
$$;

-- ───────────── Respuestas y comodín ─────────────

-- Valida que el usuario pueda jugar esta pregunta ahora y devuelve su jugador.
create function public.lock_playable(p_room_id uuid, p_index int)
returns public.players language plpgsql security definer set search_path = '' as $$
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
  return v_player;
end;
$$;
revoke execute on function public.lock_playable(uuid, int) from public, anon, authenticated;

create or replace function public.submit_answer(p_room_id uuid, p_index int, p_choice int)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_player public.players := public.lock_playable(p_room_id, p_index);
begin
  if p_choice is null then raise exception 'Respuesta no válida'; end if;
  insert into public.answers (question_id, player_id, choice)
  select q.id, v_player.id, p_choice from public.room_questions q
  where q.room_id = p_room_id and q.idx = p_index
  on conflict do nothing;
  return true;
end;
$$;

-- Da la pregunta por correcta sin revelar cuál era la respuesta.
create function public.use_wildcard(p_room_id uuid, p_index int)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_player public.players := public.lock_playable(p_room_id, p_index);
begin
  insert into public.answers (question_id, player_id, used_wildcard)
  select q.id, v_player.id, true from public.room_questions q
  where q.room_id = p_room_id and q.idx = p_index and v_player.wildcards > 0
  on conflict do nothing;
  if not found then raise exception 'No se pudo usar el comodín'; end if;
  update public.players set wildcards = 0 where id = v_player.id;
  return true;
end;
$$;

create or replace function public.get_room_status(p_room_id uuid)
returns json language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'now', clock_timestamp(),
    'participants', (select count(*) from public.players p
      where p.room_id = r.id and p.status = 'active' and p.joined_at <= r.question_started_at),
    'answers', (select count(*) from public.answers a
      join public.room_questions q on q.id = a.question_id
      where q.room_id = r.id and q.idx = r.current_index),
    'my_choice', mine.choice,
    'my_wildcard', coalesce(mine.used_wildcard, false)
  )
  from public.rooms r
  left join lateral (
    select a.choice, a.used_wildcard from public.answers a
    join public.room_questions q on q.id = a.question_id
    join public.players p on p.id = a.player_id
    where q.room_id = r.id and q.idx = r.current_index and p.user_id = auth.uid()
  ) mine on true
  where r.id = p_room_id and public.is_room_member(r.id);
$$;

-- ───────────── Partida ─────────────

create or replace function public.start_solo(p_room_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms;
begin
  select * into v_room from public.rooms
  where id = p_room_id and host_id = auth.uid() and status = 'lobby' for update;
  if not found or exists (select 1 from public.players where room_id = p_room_id and user_id <> auth.uid()) then
    raise exception 'No se puede jugar solo en esta sala';
  end if;

  insert into public.players (room_id, user_id, nickname, hearts)
  values (p_room_id, auth.uid(), 'Tú', v_room.max_hearts)
  on conflict (room_id, user_id) do nothing;

  update public.rooms set is_solo = true, eliminates = false, status = 'question', question_started_at = now()
  where id = p_room_id;
end;
$$;

create or replace function public.reveal_question(p_room_id uuid, p_index int)
returns void language plpgsql security definer set search_path = '' as $$
declare
  -- Margen para que revele el anfitrión antes de que pueda hacerlo un jugador.
  c_host_grace constant int := 3;
  v_room public.rooms;
  v_deadline timestamptz;
  v_question_id uuid;
  v_key public.room_question_keys;
  v_total int;
  v_answered int;
  v_correct int;
begin
  if not public.is_room_member(p_room_id) then return; end if;

  -- Espera las respuestas en curso y bloquea las nuevas hasta terminar.
  select * into v_room from public.rooms where id = p_room_id for update;
  if v_room.status <> 'question' or v_room.current_index <> p_index then return; end if;

  v_deadline := v_room.question_started_at + make_interval(secs => v_room.seconds);
  -- Si el anfitrión se desconecta, un jugador puede revelar con el tiempo ya vencido.
  if v_room.host_id <> auth.uid() and clock_timestamp() < v_deadline + make_interval(secs => c_host_grace) then
    return;
  end if;

  select q.id into v_question_id from public.room_questions q
  where q.room_id = p_room_id and q.idx = p_index;
  select * into v_key from public.room_question_keys where question_id = v_question_id;

  select count(*), count(a.player_id),
         count(*) filter (where a.used_wildcard or a.choice = v_key.correct_index)
  into v_total, v_answered, v_correct
  from public.players p
  left join public.answers a on a.player_id = p.id and a.question_id = v_question_id
  where p.room_id = p_room_id and p.status = 'active' and p.joined_at <= v_room.question_started_at;

  -- Antes de tiempo solo se revela si ya respondieron todos.
  if v_answered < v_total and clock_timestamp() < v_deadline then return; end if;

  with outcome as (
    select p.id,
      case when a.player_id is null then 'timeout'
           when a.used_wildcard then 'wildcard'
           when a.choice = v_key.correct_index then 'hit'
           else 'miss' end as result,
      a.answered_at,
      row_number() over (
        partition by coalesce(a.choice = v_key.correct_index, false) order by a.answered_at, p.id
      ) as place
    from public.players p
    left join public.answers a on a.player_id = p.id and a.question_id = v_question_id
    where p.room_id = p_room_id and p.status = 'active' and p.joined_at <= v_room.question_started_at
  ),
  scored as (
    select o.id, o.result,
      -- En sala, rápido es estar entre los primeros; a solas, usar menos de la mitad del tiempo.
      o.result = 'hit' and v_room.fast_slots > 0 and case when v_room.is_solo
        then o.answered_at < v_room.question_started_at + make_interval(secs => v_room.seconds / 2.0)
        else o.place <= v_room.fast_slots end as is_fast,
      case o.result when 'miss' then v_room.error_cost when 'timeout' then v_room.timeout_cost else 0 end as cost
    from outcome o
  ),
  final as (
    select s.*,
      greatest(0, p.hearts - s.cost) as hearts,
      -- Se guarda un comodín a la vez: con uno en mano no se acumula otro.
      s.is_fast and v_room.wildcard_threshold is not null and p.wildcards = 0 as counts_fast,
      p.fast_count + 1 as next_fast
    from scored s join public.players p on p.id = s.id
  )
  update public.players p set
    last_result = case when f.is_fast then 'crit' else f.result end,
    score = p.score + case when f.is_fast then 150 when f.result in ('hit', 'wildcard') then 100 else 0 end,
    hearts = f.hearts,
    status = case when v_room.eliminates and f.hearts = 0 then 'out' else 'active' end,
    wildcards = case when f.counts_fast and f.next_fast >= v_room.wildcard_threshold then 1 else p.wildcards end,
    fast_count = case when not f.counts_fast then p.fast_count
                      when f.next_fast >= v_room.wildcard_threshold then 0
                      else f.next_fast end
  from final f where f.id = p.id;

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

-- ───────────── Resúmenes (ahora con comodín) ─────────────

create or replace function public.get_room_results(p_room_id uuid)
returns json language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object(
    'text', q.text,
    'correct', q.options[k.correct_index + 1],
    'explanation', k.explanation,
    'alerts', k.alerts,
    'accuracy', round(100.0 * q.correct_count / nullif(q.participant_count, 0)),
    'mine', (select a.used_wildcard or a.choice = k.correct_index from public.answers a
      join public.players p on p.id = a.player_id
      where a.question_id = q.id and p.user_id = auth.uid()),
    'my_wildcard', exists (select 1 from public.answers a
      join public.players p on p.id = a.player_id
      where a.question_id = q.id and p.user_id = auth.uid() and a.used_wildcard)
  ) order by q.idx), '[]')
  from public.room_questions q
  join public.room_question_keys k on k.question_id = q.id
  join public.rooms r on r.id = q.room_id
  where q.room_id = p_room_id and r.status = 'finished' and public.is_room_member(r.id);
$$;

create or replace function public.get_game_report(p_room_id uuid)
returns json language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'topic', r.topic,
    'quiz_id', r.quiz_id,
    'players', (select coalesce(json_agg(json_build_object(
        'id', p.id, 'nickname', p.nickname, 'score', p.score, 'status', p.status
      ) order by p.score desc, p.joined_at), '[]') from public.players p where p.room_id = r.id),
    'questions', (select coalesce(json_agg(json_build_object(
        'text', q.text, 'correct', q.options[k.correct_index + 1],
        'answers', (select coalesce(json_agg(json_build_object(
            'player_id', p.id, 'nickname', p.nickname,
            'choice', case when a.used_wildcard then 'Comodín' else q.options[a.choice + 1] end,
            'is_correct', coalesce(a.used_wildcard or a.choice = k.correct_index, false)
          ) order by p.score desc, p.joined_at), '[]')
          from public.players p
          left join public.answers a on a.player_id = p.id and a.question_id = q.id
          where p.room_id = r.id)
      ) order by q.idx), '[]')
      from public.room_questions q
      join public.room_question_keys k on k.question_id = q.id
      where q.room_id = r.id)
  )
  from public.rooms r
  where r.id = p_room_id and r.host_id = auth.uid() and r.status = 'finished';
$$;

revoke execute on function
  public.update_settings(uuid, int, int, int, int, boolean, int, int, text),
  public.use_wildcard(uuid, int)
from public, anon;
grant execute on function
  public.update_settings(uuid, int, int, int, int, boolean, int, int, text),
  public.use_wildcard(uuid, int)
to authenticated;
