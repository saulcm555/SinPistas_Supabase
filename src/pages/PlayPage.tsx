import { Link } from 'react-router'
import { describeRules, roomRules } from '../domain/rules.ts'
import BattleScene, { type HeroStatus } from '../features/battle/BattleScene.tsx'
import { loadHero } from '../features/battle/heroes.ts'
import FinalAudit from '../features/game/FinalAudit.tsx'
import JoinForm from '../features/game/JoinForm.tsx'
import QuestionPanel from '../features/game/QuestionPanel.tsx'
import { useGame } from '../features/game/useGame.ts'
import { useHostControls } from '../features/game/useHostControls.ts'
import { useReveal } from '../features/game/useReveal.ts'
import { useSecondsLeft } from '../features/game/useSecondsLeft.ts'
import ReplayButtons from '../features/history/ReplayButtons.tsx'
import type { Player, Room } from '../lib/types.ts'
import PageShell from './PageShell.tsx'

/** Si el anfitrión se desconecta, un jugador revela cuando el tiempo ya venció. */
const HOST_ABSENT_MS = 4000

function heroStatus(room: Room, me: Player): HeroStatus {
  return {
    id: loadHero(),
    name: me.nickname,
    hearts: room.eliminates || room.is_solo ? { now: me.hearts, max: room.max_hearts } : undefined,
    wildcard: room.wildcard_threshold === null
      ? undefined
      : { isReady: me.wildcards > 0, fastCount: me.fast_count, needed: room.wildcard_threshold },
    isOut: me.status === 'out',
  }
}

export default function PlayPage({ code }: { code: string }) {
  const { game, error, refresh, findRoom, notMember } = useGame(code)
  const secondsLeft = useSecondsLeft(game)
  const isSoloHost = game !== undefined && game.room.is_solo && game.userId === game.room.host_id
  const controls = useHostControls({ game, secondsLeft, refresh, enabled: isSoloHost })
  useReveal({ game, refresh, shouldReveal: !isSoloHost && secondsLeft === 0, delayMs: HOST_ABSENT_MS })

  const me = game?.players.find((player) => player.user_id === game.userId)
  if (notMember || (game && !me)) {
    return (
      <PageShell>
        <JoinForm code={code} onJoined={async () => { await findRoom(); await refresh() }} />
      </PageShell>
    )
  }
  if (!game || !me) return <PageShell title={error || 'Cargando…'} />

  const { room, players, progress } = game
  const place = players.indexOf(me) + 1
  const isPlaying = room.status === 'question' || room.status === 'reveal'

  return (
    <PageShell compact={isPlaying}>
      {(error || controls.error) && <p role="alert" className="text-bad">{controls.error || error}</p>}

      {room.status === 'lobby' && (
        <section className="panel space-y-4">
          <h1 className="heading">¡Estás dentro, {me.nickname}!</h1>
          <p>Espera a que el anfitrión empiece. Hay {players.length} en la sala.</p>
          <h2 className="font-bold">Reglas de esta sala</h2>
          <ul className="list-inside list-disc text-base">
            <li>{room.question_count} preguntas</li>
            {describeRules(roomRules(room)).map((rule) => <li key={rule}>{rule}</li>)}
          </ul>
        </section>
      )}

      {isPlaying && (
        <>
          <p className="flex justify-between text-base font-semibold">
            <span>Pregunta {room.current_index + 1} de {room.question_count}</span>
            <span>{me.score} puntos{!room.is_solo && ` · puesto ${place}`}</span>
          </p>
          <BattleScene sceneId={room.id} eventId={room.reveal_event_id} monster={room.monster} monsterHp={room.monster_hp}
            result={room.status === 'reveal' ? me.last_result : null} hero={heroStatus(room, me)}
            isCharging={room.status === 'question' && (progress.my_choice !== null || progress.my_wildcard)} />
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
