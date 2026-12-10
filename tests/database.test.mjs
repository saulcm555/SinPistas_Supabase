import { PGlite } from '@electric-sql/pglite'
import fs from 'node:fs'
const dir = new URL('../supabase/migrations/', import.meta.url)
const db = new PGlite()
await db.exec(`create role anon; create role authenticated; create role service_role;
create schema auth; create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
grant usage on schema auth, public to anon, authenticated, service_role; create publication supabase_realtime;
alter default privileges in schema public grant execute on functions to public, anon, authenticated, service_role;`)
for (const f of fs.readdirSync(dir).sort()) { await db.exec(fs.readFileSync(new URL(f, dir), 'utf8')); console.log('migración ok', f) }

const U = (n) => `00000000-0000-0000-0000-00000000000${n}`
for (let i = 1; i <= 5; i++) await db.query('insert into auth.users values ($1)', [U(i)])
let fails = 0
const check = (name, cond, extra = '') => { if (!cond) fails++; console.log(cond ? '  ok  ' : '  FALLA', name, cond ? '' : JSON.stringify(extra)) }
// Ejecuta como un usuario real, con el rol authenticated.
async function as(n, sql, params = []) {
  await db.exec(`select set_config('app.uid', '${U(n)}', false); set role authenticated;`)
  try { return (await db.query(sql, params)).rows } finally { await db.exec('reset role') }
}
const fails_ = async (p) => { try { await p; return false } catch { return true } }
const adm = async (sql, p = []) => (await db.query(sql, p)).rows
const room = async (id) => (await adm('select * from rooms where id=$1', [id]))[0]
const pl = async (id, n) => (await adm('select * from players where room_id=$1 and user_id=$2', [id, U(n)]))[0]
const right = async (id, i) => (await adm('select k.correct_index c from room_questions q join room_question_keys k on k.question_id=q.id where room_id=$1 and idx=$2', [id, i]))[0].c
async function newRoom(count = 5) {
  const [{ c }] = await as(1, 'select create_room_from_quiz(null,$1,20) c', [count])
  const [{ i }] = await as(1, 'select find_my_room($1) i', [c])
  return { code: c, id: i }
}
const answer = async (id, i, n, ok) => { const c = await right(id, i); return as(n, 'select submit_answer($1,$2,$3)', [id, i, ok ? c : (c + 1) % 4]) }
const reveal = (id, i, n = 1) => as(n, 'select reveal_question($1,$2)', [id, i])
const next = (id, i) => as(1, 'select next_question($1,$2)', [id, i])
// Adelanta el reloj: la pregunta empezó hace s segundos y todos habían entrado antes.
const expire = async (id, s) => { await adm("update players set joined_at = now() - interval '1 hour' where room_id=$1", [id]); await adm('update rooms set question_started_at = now() - make_interval(secs => $2) where id=$1', [id, s]) }
const settings = (id, o = {}, n = 1) => { const s = { sec: 20, h: 3, e: 1, t: 1, el: true, f: 3, w: 2, k: 'honor', ...o }; return as(n, 'select update_settings($1,$2,$3,$4,$5,$6,$7,$8,$9)', [id, s.sec, s.h, s.e, s.t, s.el, s.f, s.w, s.k]) }
const join = (code, n, name) => as(n, 'select join_room($1,$2)', [code, name])

console.log('VALORES AUTOMÁTICOS')
for (const [n, h, w] of [[3, 2, 2], [5, 3, 3], [10, 6, 5]]) { const r = await room((await newRoom(n)).id); check(`${n} preguntas → ${h} corazones y comodín con ${w}`, r.max_hearts === h && r.wildcard_threshold === w, r) }

console.log('REGLAS')
let R = await newRoom()
await join(R.code, 2, 'Ana')
check('jugador no cambia reglas', await fails_(settings(R.id, {}, 2)))
check('corazones > N rechazado', await fails_(settings(R.id, { h: 6 })))
check('corazones 0 rechazado', await fails_(settings(R.id, { h: 0 })))
check('corazones null rechazado', await fails_(settings(R.id, { h: null })))
check('segundos inválidos', await fails_(settings(R.id, { sec: 12 })))
check('comodín = N rechazado', await fails_(settings(R.id, { w: 5 })))
check('rápidos inválidos', await fails_(settings(R.id, { f: 2 })))
await settings(R.id, { h: 2, w: 2, f: 1 })
check('corazones se aplican a quien ya entró', (await pl(R.id, 2)).hearts === 2)
await join(R.code, 3, 'Leo')
check('y a quien entra después', (await pl(R.id, 3)).hearts === 2)
await settings(R.id, { h: 2, f: 0, w: 2 })
check('sin rápidos no hay comodín', (await room(R.id)).wildcard_threshold === null)
await settings(R.id, { h: 2, w: 2, f: 1 })
await as(1, 'select start_game($1)', [R.id])
check('reglas bloqueadas al empezar', await fails_(settings(R.id)))

console.log('CORAZONES, RÁPIDOS Y COMODÍN (K=1, comodín con 2)')
check('no usa comodín sin tenerlo', await fails_(as(2, 'select use_wildcard($1,0)', [R.id])))
await answer(R.id, 0, 2, true); await answer(R.id, 0, 3, true); await reveal(R.id, 0)
let a = await pl(R.id, 2), l = await pl(R.id, 3)
check('primero = crítico 150', a.last_result === 'crit' && a.score === 150 && a.fast_count === 1, a)
check('segundo = golpe 100', l.last_result === 'hit' && l.score === 100 && l.fast_count === 0, l)
await next(R.id, 0)
await answer(R.id, 1, 2, true); await answer(R.id, 1, 3, false); await reveal(R.id, 1)
a = await pl(R.id, 2); l = await pl(R.id, 3)
check('gana comodín con 2 rápidas', a.wildcards === 1 && a.fast_count === 0, a)
check('fallo quita 1 corazón', l.hearts === 1 && l.status === 'active', l)
await next(R.id, 1)
await as(2, 'select use_wildcard($1,2)', [R.id])
check('no responde tras el comodín (se ignora)', (await answer(R.id, 2, 2, false)).length === 1)
check('no usa dos comodines', await fails_(as(2, 'select use_wildcard($1,2)', [R.id])))
const st = (await as(2, 'select get_room_status($1) s', [R.id]))[0].s
check('estado informa comodín', st.my_wildcard === true && st.my_choice === null, st)
const hpBefore = Number((await room(R.id)).monster_hp)
await answer(R.id, 2, 3, true); await reveal(R.id, 2)
a = await pl(R.id, 2); l = await pl(R.id, 3)
check('comodín = 100 sin crítico', a.last_result === 'wildcard' && a.score === 400 && a.fast_count === 0 && a.wildcards === 0, a)
check('comodín no ocupa puesto rápido', l.last_result === 'crit', l)
check('comodín daña al jefe', Math.abs(hpBefore - Number((await room(R.id)).monster_hp) - 100 / 3.5) < 0.01)
await next(R.id, 2)
await answer(R.id, 3, 2, true)
await reveal(R.id, 3)
check('no revela si falta alguien y hay tiempo', (await room(R.id)).status === 'question')
await expire(R.id, 21); await reveal(R.id, 3)
l = await pl(R.id, 3)
check('tiempo agotado quita corazón y deja K.O.', l.last_result === 'timeout' && l.hearts === 0 && l.status === 'out', l)
await next(R.id, 3)
check('K.O. no responde', await fails_(answer(R.id, 4, 3, true)))
check('K.O. no usa comodín', await fails_(as(3, 'select use_wildcard($1,4)', [R.id])))
check('K.O. sigue viendo preguntas', (await as(3, 'select * from room_questions where room_id=$1', [R.id])).length === 5)
await answer(R.id, 4, 2, true)
await reveal(R.id, 4); await next(R.id, 4)
check('termina', (await room(R.id)).status === 'finished')
const res = (await as(2, 'select get_room_results($1) s', [R.id]))[0].s
check('resumen cuenta comodín', res[2].mine === true && res[2].my_wildcard === true, res[2])
const rep = (await as(1, 'select get_game_report($1) s', [R.id]))[0].s
check('reporte muestra comodín', rep.questions[2].answers.find((x) => x.nickname === 'Ana').choice === 'Comodín', rep.questions[2])

console.log('ANFITRIÓN DESCONECTADO')
R = await newRoom(); await join(R.code, 2, 'Ana'); await as(1, 'select start_game($1)', [R.id])
await answer(R.id, 0, 2, true); await reveal(R.id, 0, 2)
check('jugador no revela antes', (await room(R.id)).status === 'question')
await expire(R.id, 24); await reveal(R.id, 0, 4)
check('un extraño nunca revela', (await room(R.id)).status === 'question')
await reveal(R.id, 0, 2)
check('jugador revela con tiempo vencido', (await room(R.id)).status === 'reveal')

console.log('PRESETS')
R = await newRoom(); await join(R.code, 2, 'Ana'); await settings(R.id, { e: 1, t: 2, w: null }); await as(1, 'select start_game($1)', [R.id])
await expire(R.id, 21); await reveal(R.id, 0)
check('supervivencia: tiempo agotado −2', (await pl(R.id, 2)).hearts === 1)
R = await newRoom(); await join(R.code, 2, 'Ana'); await settings(R.id, { e: 0, t: 0, el: false }); await as(1, 'select start_game($1)', [R.id])
await answer(R.id, 0, 2, false); await reveal(R.id, 0)
check('relajado: no pierde corazones', (await pl(R.id, 2)).hearts === 3)

console.log('SOLO')
R = await newRoom(); await as(1, 'select start_solo($1)', [R.id])
check('nadie entra a la práctica', await fails_(join(R.code, 2, 'Ana')))
for (let i = 0; i < 5; i++) { await answer(R.id, i, 1, i === 0); await reveal(R.id, i); await next(R.id, i) }
a = await pl(R.id, 1)
check('solo: sin K.O. aunque pierda todo', a.status === 'active' && a.hearts === 0 && (await room(R.id)).status === 'finished', a)

console.log('SEGURIDAD')
check('no lee respuestas', await fails_(as(2, 'select * from answers')))
check('no lee claves', await fails_(as(2, 'select * from room_question_keys')))
check('no lee uso de IA', await fails_(as(2, 'select * from ai_usage')))
check('no se regala comodín', await fails_(as(2, 'update players set wildcards=1')))
check('no reserva IA', await fails_(as(2, 'select reserve_ai_generation($1,1,1)', [U(2)])))
check('no llama función interna', await fails_(as(2, 'select lock_playable($1,0)', [R.id])))
const rsv = async (n, u, t) => (await adm('select reserve_ai_generation($1,$2,$3) r', [U(n), u, t]))[0].r
check('límite por usuario', (await rsv(2, 1, 9)) && !(await rsv(2, 1, 9)))
check('límite total', !(await rsv(3, 9, 1)))
console.log(fails ? `\n${fails} FALLAS` : '\nTODO OK')
process.exit(fails ? 1 : 0)
