import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useState } from 'react'
import BattleScene from '../features/battle/BattleScene.tsx'
import FinalAudit from '../features/game/FinalAudit.tsx'
import Ranking from '../features/game/Ranking.tsx'
import { useGame } from '../features/game/useGame.ts'
import { useSecondsLeft } from '../features/game/useSecondsLeft.ts'
import { nextQuestion, revealQuestion, startGame } from '../lib/api.ts'
import PageShell from './PageShell.tsx'

export default function HostPage({ code }: { code: string }) {
  const { game, error, refresh, notMember } = useGame(code)
  const secondsLeft = useSecondsLeft(game)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState('')

  const roomId = game?.room.id
  const index = game?.room.current_index
  const isHost = game !== undefined && game.userId === game.room.host_id
  const everyoneAnswered = game !== undefined && game.progress.answers >= game.progress.participants
  const shouldReveal = isHost && secondsLeft !== null && (secondsLeft === 0 || everyoneAnswered)

  // reveal_question es idempotente y el servidor comprueba el tiempo: reintentar es seguro.
  useEffect(() => {
    if (!shouldReveal || roomId === undefined || index === undefined) return
    const reveal = () => void revealQuestion(roomId, index).then(refresh, () => undefined)
    reveal()
    const timer = setInterval(reveal, 1000)
    return () => clearInterval(timer)
  }, [shouldReveal, roomId, index, refresh])

  if (notMember || (game && !isHost)) return <PageShell title="Esta sala no es tuya" />
  if (!game) return <PageShell title={error || 'Cargando…'} />

  const { room, players, question, progress } = game
  const joinUrl = `${window.location.origin}/j/${room.code}`

  async function act(action: () => Promise<void>) {
    setBusy(true)
    setActionError('')
    try {
      await action()
      await refresh()
    } catch {
      setActionError('No se pudo continuar. Inténtalo otra vez.')
    } finally {
      setBusy(false)
    }
  }

  const isReveal = room.status === 'reveal'

  return (
    <PageShell title={room.topic}>
      {(error || actionError) && <p role="alert" className="text-bad">{actionError || error}</p>}

      {room.status === 'lobby' && (
        <>
          <div className="self-center rounded-lg bg-white p-4"><QRCodeSVG value={joinUrl} size={240} /></div>
          <p className="text-center text-5xl font-bold tracking-widest">{room.code}</p>
          <p className="text-center">{room.question_count} preguntas · {room.seconds} s · {room.max_hearts} corazones</p>
          <p className="text-center">{players.map((p) => p.nickname).join(' · ') || 'Esperando jugadores…'}</p>
          <button className="btn" disabled={busy || players.length === 0} onClick={() => void act(() => startGame(room.id))}>
            Empezar ({players.length})
          </button>
        </>
      )}

      {room.status !== 'lobby' && (
        <BattleScene eventId={room.reveal_event_id} monster={room.monster} monsterHp={room.monster_hp} isHit={isReveal} />
      )}

      {(room.status === 'question' || isReveal) && question && (
        <>
          <p>Pregunta {room.current_index + 1} de {room.question_count}</p>
          <h2 className="text-2xl font-bold">{question.text}</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {question.options.map((option, i) => (
              <li key={option} className={`rounded-lg p-4 ${i === room.revealed_correct_index ? 'bg-good text-night' : 'bg-panel'}`}>
                {option}
              </li>
            ))}
          </ul>
          {room.status === 'question' && (
            <p className="text-center text-2xl">{secondsLeft} s · {progress.answers}/{progress.participants} respondieron</p>
          )}
          {isReveal && (
            <>
              <p>{room.revealed_explanation}</p>
              <Ranking players={players} limit={5} />
              <button className="btn" disabled={busy} onClick={() => void act(() => nextQuestion(room.id, room.current_index))}>
                {room.current_index + 1 >= room.question_count ? 'Ver resultados' : 'Siguiente'}
              </button>
            </>
          )}
        </>
      )}

      {room.status === 'finished' && (
        <>
          <h2 className="text-2xl font-bold">Podio</h2>
          <Ranking players={players} />
          <FinalAudit roomId={room.id} />
        </>
      )}
    </PageShell>
  )
}
