import { QRCodeSVG } from 'qrcode.react'
import { Navigate } from 'react-router'
import { loadHero } from '../features/battle/heroes.ts'
import BattleScene from '../features/battle/BattleScene.tsx'
import AnswerOptions from '../features/game/AnswerOptions.tsx'
import FinalAudit from '../features/game/FinalAudit.tsx'
import Ranking from '../features/game/Ranking.tsx'
import RulesPanel from '../features/game/RulesPanel.tsx'
import TimerBar from '../features/game/TimerBar.tsx'
import { useGame } from '../features/game/useGame.ts'
import { useHostControls } from '../features/game/useHostControls.ts'
import { useSecondsLeft } from '../features/game/useSecondsLeft.ts'
import ReplayButtons from '../features/history/ReplayButtons.tsx'
import RoomAnswers from '../features/history/RoomAnswers.tsx'
import { startGame, startSoloGame, updateSettings } from '../lib/api.ts'
import type { Player } from '../lib/types.ts'
import PageShell from './PageShell.tsx'

const HITS: ReadonlySet<Player['last_result']> = new Set(['crit', 'hit', 'wildcard'])

/** La ronda vista desde el proyector: la sala golpea si al menos alguien acertó. */
function roundSummary(players: Player[]) {
  const played = players.filter((player) => player.last_result !== null)
  const hits = played.filter((player) => HITS.has(player.last_result)).length
  const crits = played.filter((player) => player.last_result === 'crit').length
  return {
    result: crits > 0 ? 'crit' : hits > 0 ? 'hit' : 'miss',
    text: `${hits} ataques · ${crits} críticos · ${played.length - hits} fallos`,
  } as const
}

export default function HostPage({ code }: { code: string }) {
  const { game, error, refresh, notMember } = useGame(code)
  const secondsLeft = useSecondsLeft(game)
  const isHost = game !== undefined && game.userId === game.room.host_id
  const controls = useHostControls({ game, secondsLeft, refresh, enabled: isHost && !game.room.is_solo })

  if (notMember || (game && !isHost)) return <PageShell title="Esta sala no es tuya" />
  if (!game) return <PageShell title={error || 'Cargando…'} />
  if (game.room.is_solo) return <Navigate to={`/j/${game.room.code}`} replace />

  const { room, players, question, progress } = game
  const isReveal = room.status === 'reveal'
  const round = isReveal ? roundSummary(players) : null

  return (
    <PageShell title={room.topic} wide>
      {(error || controls.error) && <p role="alert" className="text-bad">{controls.error || error}</p>}

      {room.status === 'lobby' && (
        <div className="grid gap-5 md:grid-cols-2">
          <section className="panel flex flex-col items-center gap-4 text-center">
            <p className="font-bold">Escanea para jugar</p>
            <div className="bg-white p-4">
              <QRCodeSVG value={`${window.location.origin}/j/${room.code}`} size={240} title="Código QR para entrar" />
            </div>
            <p className="font-sans text-5xl font-extrabold tracking-widest text-gold">{room.code}</p>
          </section>
          <section className="panel flex flex-col gap-4">
            <h2 className="heading">Jugadores: {players.length}</h2>
            <ul className="flex flex-1 flex-wrap content-start gap-2">
              {players.map((player) => (
                <li key={player.id} className="anim-pop h-fit bg-panel-light px-3 py-1 font-semibold">{player.nickname}</li>
              ))}
              {players.length === 0 && <li className="opacity-80">Esperando a que alguien entre…</li>}
            </ul>
            <button className="btn" disabled={controls.busy || players.length === 0}
              onClick={() => void controls.act(() => startGame(room.id))}>
              Empezar
            </button>
            {players.length === 0 && (
              <button className="btn btn-secondary" disabled={controls.busy}
                onClick={() => void controls.act(() => startSoloGame(room.code))}>
                Jugar solo
              </button>
            )}
          </section>
          <div className="md:col-span-2">
            <RulesPanel room={room} playerCount={players.length} disabled={controls.busy}
              onChange={(rules) => void controls.act(() => updateSettings(room.id, rules))} />
          </div>
        </div>
      )}

      {room.status !== 'lobby' && (
        <BattleScene sceneId={room.id} eventId={room.reveal_event_id} monster={room.monster} monsterHp={room.monster_hp}
          result={round?.result ?? null} summary={round?.text} hero={{ id: loadHero(), name: 'Equipo' }} />
      )}

      {(room.status === 'question' || isReveal) && question && (
        <>
          {secondsLeft !== null && <TimerBar secondsLeft={secondsLeft} total={room.seconds} />}
          <div>
            <p className="opacity-80">
              Pregunta {room.current_index + 1} de {room.question_count}
              {!isReveal && ` · ${progress.answers} de ${progress.participants} respondieron`}
            </p>
            <h2 className="text-2xl font-extrabold sm:text-4xl">{question.text}</h2>
          </div>
          <AnswerOptions options={question.options} choice={null} correctIndex={room.revealed_correct_index} />
          {isReveal && (
            <>
              <p className="panel">{room.revealed_explanation}</p>
              <Ranking players={players} limit={5} />
              <button className="btn sticky bottom-4" disabled={controls.busy} onClick={() => void controls.next()}>
                {room.current_index + 1 >= room.question_count ? 'Ver resultados' : 'Siguiente pregunta'}
              </button>
            </>
          )}
        </>
      )}

      {room.status === 'finished' && (
        <>
          <h2 className="heading">Podio</h2>
          <Ranking players={players} />
          <RoomAnswers roomId={room.id} />
          <FinalAudit roomId={room.id} view="host" />
          {room.quiz_id && (
            <section className="space-y-3">
              <h2 className="heading">Repetir esta trivia</h2>
              <ReplayButtons quizId={room.quiz_id} />
            </section>
          )}
        </>
      )}
    </PageShell>
  )
}
