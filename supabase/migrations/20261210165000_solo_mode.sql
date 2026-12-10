-- Modo solo: el anfitrión juega su propia sala para practicar, sin eliminación.

alter table public.rooms add column is_solo boolean not null default false;

-- Convierte una sala vacía en práctica, añade al anfitrión como jugador y empieza.
create function public.start_solo(p_room_id uuid)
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

  update public.rooms set is_solo = true, status = 'question', question_started_at = now()
  where id = p_room_id;
end;
$$;
revoke execute on function public.start_solo(uuid) from public, anon;
grant execute on function public.start_solo(uuid) to authenticated;

-- Nadie más puede entrar a una práctica.
create or replace function public.join_room(p_code text, p_nickname text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_name text := trim(regexp_replace(coalesce(p_nickname, ''), '\s+', ' ', 'g'));
  v_room public.rooms;
begin
  select * into v_room from public.rooms where code = upper(trim(p_code)) and status <> 'finished' and not is_solo;
  if v_uid is null or not found or char_length(v_name) not between 1 and 16 then
    raise exception 'No se pudo unir a la sala';
  end if;
  insert into public.players (room_id, user_id, nickname, hearts)
  values (v_room.id, v_uid, v_name, v_room.max_hearts)
  on conflict (room_id, user_id) do nothing;
  return v_room.id;
end;
$$;

-- En solitario se pierden corazones pero no hay K.O.
create or replace function public.reveal_question(p_room_id uuid, p_index int)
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
    status = case when not v_room.is_solo and not o.is_correct and p.hearts <= 1 then 'out' else 'active' end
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
