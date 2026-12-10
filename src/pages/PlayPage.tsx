import { useState, type FormEvent } from 'react'
import BattleScene from '../features/battle/BattleScene.tsx'
import FinalAudit from '../features/game/FinalAudit.tsx'
import { useGame } from '../features/game/useGame.ts'
import { useSecondsLeft } from '../features/game/useSecondsLeft.ts'
import { joinRoom, submitAnswer } from '../lib/api.ts'
import type { Player } from '../lib/types.ts'
import PageShell from './PageShell.tsx'

const RESULT_TEXT: Record<NonNullable<Player['last_result']>, string> = {
  crit: '¡Crítico! +150',
  hit: '¡Acertaste! +100',
  miss: 'Fallaste: pierdes un corazón',
  timeout: 'Se acabó el tiempo: pierdes un corazón',
}

export default function PlayPage({ code }: { code: string }) {
  const { game, error, refresh, findRoom, notMember } = useGame(code)
  const secondsLeft = useSecondsLeft(game)
  const [pending, setPending] = useState<{ index: number; choice: number }>()
  const [answerError, setAnswerError] = useState('')

  const me = game?.players.find((player) => player.user_id === game.userId)
  if (notMember || (game && !me)) {
    return <JoinForm code={code} onJoined={async () => { await findRoom(); await refresh() }} />
  }
  if (!game || !me) return <PageShell title={error || 'Cargando…'} />

  const { room, question, players, progress } = game
  const choice = pending?.index === room.current_index ? pending.choice : progress.my_choice
  const joinedLate = room.question_started_at !== null && me.joined_at > room.question_started_at
  const canAnswer =
    room.status === 'question' && me.status === 'active' && !joinedLate && choice === null && secondsLeft !== 0

  async function answer(selected: number) {
    const index = room.current_index
    setPending({ index, choice: selected })
    setAnswerError('')
    try {
      await submitAnswer(room.id, index, selected)
    } catch {
      setPending(undefined)
      setAnswerError('No se registró tu respuesta.')
    }
  }

  function statusText() {
    if (room.status === 'reveal') return me?.last_result ? RESULT_TEXT[me.last_result] : 'Juegas desde la siguiente'
    if (me?.status === 'out') return 'K.O.: sigue la batalla desde aquí'
    if (joinedLate) return 'Juegas desde la siguiente pregunta'
    if (choice !== null) return 'Respuesta registrada · ataque cargado'
    return `${secondsLeft} s`
  }

  return (
    <PageShell title={me.nickname}>
      <p className="flex justify-between">
        <span aria-label={`${me.hearts} corazones`}>{'♥'.repeat(me.hearts)}{'♡'.repeat(room.max_hearts - me.hearts)}</span>
        <span>{me.score} puntos · puesto {players.indexOf(me) + 1}</span>
      </p>
      {(error || answerError) && <p role="alert" className="text-bad">{answerError || error}</p>}

      {room.status === 'lobby' && <p>¡Estás dentro! Espera a que el anfitrión empiece.</p>}

      {room.status !== 'lobby' && (
        <BattleScene eventId={room.reveal_event_id} monster={room.monster} monsterHp={room.monster_hp} isHit={room.status === 'reveal'} />
      )}

      {(room.status === 'question' || room.status === 'reveal') && question && (
        <>
          <h2 className="text-xl font-bold">{question.text}</h2>
          <div className="grid gap-3">
            {question.options.map((option, i) => {
              const isCorrect = i === room.revealed_correct_index
              const color = isCorrect ? 'bg-good text-night' : choice === i ? 'bg-cream text-night' : 'bg-panel'
              return (
                <button key={option} disabled={!canAnswer} onClick={() => void answer(i)}
                  className={`rounded-lg p-4 text-left font-bold ${color}`}>
                  {option}
                </button>
              )
            })}
          </div>
          <p aria-live="polite" className="text-center font-bold">{statusText()}</p>
          {room.status === 'reveal' && <p>{room.revealed_explanation}</p>}
        </>
      )}

      {room.status === 'finished' && (
        <>
          <p className="text-2xl font-bold">Quedaste en el puesto {players.indexOf(me) + 1} de {players.length}</p>
          <FinalAudit roomId={room.id} onlyMistakes />
        </>
      )}
    </PageShell>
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
      setError('No se pudo unir a la sala.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <PageShell title={`Sala ${code.toUpperCase()}`}>
      <form onSubmit={join} className="space-y-4">
        <input className="field" aria-label="Tu apodo" placeholder="Tu apodo" maxLength={16} required pattern=".*\S.*"
          value={nickname} onChange={(e) => setNickname(e.target.value)} />
        <p className="text-sm opacity-80">
          Tu nombre y tus puntos serán visibles para la sala.
        </p>
        <button className="btn w-full" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
        {error && <p role="alert" className="text-bad">{error}</p>}
      </form>
    </PageShell>
  )
}
