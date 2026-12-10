-- Historial: cada sala recuerda su trivia para repetirla y revisar las respuestas.

alter table public.rooms add column quiz_id uuid references public.quizzes (id) on delete set null;
create index rooms_quiz_id_idx on public.rooms (quiz_id);

-- Igual que antes, ahora guardando quiz_id.
create or replace function public.create_room_from_quiz(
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

    insert into public.rooms (code, quiz_id, host_id, topic, monster, question_count, seconds, max_hearts)
    values (v_code, v_quiz.id, v_uid, v_quiz.topic, v_quiz.monster, v_count,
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

-- Trivias del usuario (sin respuestas) con sus partidas terminadas.
create function public.get_my_history()
returns json language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(h order by h.created_at desc), '[]') from (
    select q.id, q.topic, q.created_at, jsonb_array_length(q.questions) as question_count,
      (select coalesce(json_agg(json_build_object(
          'room_id', r.id, 'played_at', r.created_at, 'is_solo', r.is_solo,
          'players', (select count(*) from public.players p where p.room_id = r.id)
        ) order by r.created_at desc), '[]')
       from public.rooms r
       where r.quiz_id = q.id and r.host_id = auth.uid() and r.status = 'finished') as games
    from public.quizzes q
    where q.owner_id = auth.uid()
    order by q.created_at desc
    limit 50
  ) h;
$$;

-- Qué respondió cada jugador: solo para el anfitrión y con la partida terminada.
create function public.get_game_report(p_room_id uuid)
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
            'choice', q.options[a.choice + 1], 'is_correct', coalesce(a.choice = k.correct_index, false)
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

revoke execute on function public.get_my_history(), public.get_game_report(uuid) from public, anon;
grant execute on function public.get_my_history(), public.get_game_report(uuid) to authenticated;
