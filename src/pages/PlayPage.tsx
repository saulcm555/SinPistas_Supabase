import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import BattleScene from '../features/battle/BattleScene.tsx'
import AnswerOptions from '../features/game/AnswerOptions.tsx'
import FinalAudit from '../features/game/FinalAudit.tsx'
import Hearts from '../features/game/Hearts.tsx'
import TimerBar from '../features/game/TimerBar.tsx'
import { useGame } from '../features/game/useGame.ts'
import { useHostControls } from '../features/game/useHostControls.ts'
import { useSecondsLeft } from '../features/game/useSecondsLeft.ts'
import ReplayButtons from '../features/history/ReplayButtons.tsx'
import { joinRoom, submitAnswer } from '../lib/api.ts'
import type { GameState, Player } from '../lib/types.ts'
import PageShell from './PageShell.tsx'

type LastResult = NonNullable<Player['last_result']>

const RESULT_TEXT: Record<LastResult, string> = {
  crit: '¡Correcto y rápido! +150',
  hit: '¡Correcto! +100',
  miss: 'Incorrecto',
  timeout: 'Se acabó el tiempo',
}
const isRight = (result: LastResult | null) => result === 'crit' || result === 'hit'

export default function PlayPage({ code }: { code: string }) {
  const { game, error, refresh, findRoom, notMember } = useGame(code)
  const secondsLeft = useSecondsLeft(game)
  const isSoloHost = game !== undefined && game.room.is_solo && game.userId === game.room.host_id
  const controls = useHostControls({ game, secondsLeft, refresh, enabled: isSoloHost })

  const me = game?.players.find((player) => player.user_id === game.userId)
  if (notMember || (game && !me)) {
    return <JoinForm code={code} onJoined={async () => { await findRoom(); await refresh() }} />
  }
  if (!game || !me) return <PageShell title={error || 'Cargando…'} />

  const { room, players } = game
  const place = players.indexOf(me) + 1
  const isPlaying = room.status === 'question' || room.status === 'reveal'

  return (
    <PageShell>
      {(error || controls.error) && <p role="alert" className="text-bad">{controls.error || error}</p>}

      {room.status === 'lobby' && (
        <section className="panel space-y-3 text-center">
          <h1 className="heading">¡Estás dentro, {me.nickname}!</h1>
          <p>Espera a que el anfitrión empiece.</p>
          <p className="opacity-80">{players.length} en la sala · {room.question_count} preguntas</p>
        </section>
      )}

      {isPlaying && (
        <>
          <div className="flex items-center justify-between gap-3 font-semibold">
            {room.is_solo ? <span>Práctica</span> : <Hearts hearts={me.hearts} max={room.max_hearts} />}
            <span>{me.score} puntos{!room.is_solo && ` · puesto ${place}`}</span>
          </div>
          <BattleScene eventId={room.reveal_event_id} monster={room.monster} monsterHp={room.monster_hp}
            result={room.status === 'reveal' ? me.last_result : null} />
          <QuestionPanel key={room.current_index} game={game} me={me} secondsLeft={secondsLeft} onAnswered={refresh} />
          {isSoloHost && room.status === 'reveal' && (
            <button className="btn sticky bottom-4" disabled={controls.busy} onClick={() => void controls.next()}>
              {room.current_index + 1 >= room.question_count ? 'Ver mis resultados' : 'Siguiente pregunta'}
            </button>
          )}
        </>
      )}

      {room.status === 'finished' && (
        <>
          <h1 className="heading">{room.is_solo ? '¡Práctica terminada!' : `Puesto ${place} de ${players.length}`}</h1>
          <p>{me.score} puntos · {room.monster_hp === 0 ? `¡${room.monster.name} cayó!` : `${room.monster.name} sobrevivió`}</p>
          <FinalAudit roomId={room.id} view="player" />
          {isSoloHost && room.quiz_id && (
            <section className="space-y-3">
              <h2 className="heading">Repetir esta trivia</h2>
              <ReplayButtons quizId={room.quiz_id} />
            </section>
          )}
          <Link to="/" className="text-center underline">Crear otra trivia</Link>
        </>
      )}
    </PageShell>
  )
}

interface QuestionPanelProps {
  game: GameState
  me: Player
  secondsLeft: number | null
  onAnswered: () => Promise<void>
}

/** Se monta una vez por pregunta (key), así la elección pendiente nunca pasa a la siguiente. */
function QuestionPanel({ game, me, secondsLeft, onAnswered }: QuestionPanelProps) {
  const { room, question, progress } = game
  const [pendingChoice, setPendingChoice] = useState<number | null>(null)
  const [error, setError] = useState('')

  if (!question || question.idx !== room.current_index) return <p>Cargando pregunta…</p>

  const choice = pendingChoice ?? progress.my_choice
  const isReveal = room.status === 'reveal'
  const isOut = me.status === 'out'
  const joinedLate = room.question_started_at !== null && me.joined_at > room.question_started_at

  async function answer(selected: number) {
    setPendingChoice(selected)
    setError('')
    try {
      await submitAnswer(room.id, room.current_index, selected)
      await onAnswered()
    } catch {
      setPendingChoice(null)
      setError('No se registró tu respuesta.')
    }
  }

  function status() {
    if (isReveal) return me.last_result ? RESULT_TEXT[me.last_result] : isOut ? 'Estás K.O.' : 'Juegas desde la siguiente pregunta'
    if (isOut) return 'Estás K.O.: mira la batalla desde aquí'
    if (joinedLate) return 'Juegas desde la siguiente pregunta'
    if (choice !== null) return 'Respuesta registrada · ataque cargado'
    return secondsLeft === 0 ? 'Se acabó el tiempo' : 'Elige tu respuesta'
  }

  return (
    <>
      {secondsLeft !== null && <TimerBar secondsLeft={secondsLeft} total={room.seconds} />}
      <div>
        <p className="text-base opacity-80">Pregunta {room.current_index + 1} de {room.question_count}</p>
        <h1 className="text-xl font-extrabold sm:text-2xl">{question.text}</h1>
      </div>
      <AnswerOptions options={question.options} choice={choice} correctIndex={room.revealed_correct_index}
        disabled={room.status !== 'question' || isOut || joinedLate || choice !== null || secondsLeft === 0}
        onAnswer={(selected) => void answer(selected)} />
      <div className={isReveal ? `anim-pop border-l-8 bg-panel p-4 ${isRight(me.last_result) ? 'border-good' : 'border-bad'}` : 'text-center'}>
        <p aria-live="polite" className={`font-bold ${error ? 'text-bad' : ''}`}>{error || status()}</p>
        {isReveal && <p className="mt-1 text-base">{room.revealed_explanation}</p>}
      </div>
    </>
  )
}

function JoinForm({ code, onJoined }: { code: string; onJoined: () => Promise<void> }) {
  const [nickname, setNickname] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function join(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await joinRoom(code, nickname)
      await onJoined()
    } catch {
      setError('No se pudo unir a la sala. Revisa el código.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <PageShell>
      <form onSubmit={join} className="panel my-auto space-y-4">
        <h1 className="heading">Sala {code.toUpperCase()}</h1>
        <input className="field" aria-label="Tu apodo" placeholder="Tu apodo" maxLength={16} required pattern=".*\S.*"
          value={nickname} onChange={(e) => setNickname(e.target.value)} />
        <p className="text-sm opacity-80">
          La sala verá tu apodo y tus puntos. Al terminar, el anfitrión también verá tus respuestas.
        </p>
        <button className="btn w-full" disabled={busy}>{busy ? 'Entrando…' : 'Entrar a jugar'}</button>
        {error && <p role="alert" className="text-bad">{error}</p>}
      </form>
    </PageShell>
  )
}
