import { useState } from 'react'
import { playWildcard, submitAnswer } from '../../lib/api.ts'
import { readSession, writeSession } from '../../lib/storage.ts'
import type { GameState, Player } from '../../lib/types.ts'
import AnswerOptions from './AnswerOptions.tsx'
import TimerBar from './TimerBar.tsx'

type LastResult = NonNullable<Player['last_result']>

const RESULT_TEXT: Record<LastResult, string> = {
  crit: '¡Correcto y rápido! +150',
  hit: '¡Correcto! +100',
  wildcard: '¡Comodín! Cuenta como correcta: +100',
  miss: 'Incorrecto',
  timeout: 'Se acabó el tiempo',
}

interface QuestionPanelProps {
  game: GameState
  me: Player
  secondsLeft: number | null
  onAnswered: () => Promise<void>
}

/** Pregunta en curso. Se monta una vez por pregunta (key), así la elección nunca pasa a la siguiente. */
export default function QuestionPanel({ game, me, secondsLeft, onAnswered }: QuestionPanelProps) {
  const { room, question, progress } = game
  // Modo honor: un jugador K.O. responde solo en su navegador; nunca llega al servidor.
  const ghostKey = `ghost-choice:${room.id}:${room.current_index}`
  const [ghostChoice, setGhostChoice] = useState(() => {
    const saved = readSession(ghostKey)
    return saved === null ? null : Number(saved)
  })
  const [pendingChoice, setPendingChoice] = useState<number | null>(null)
  const [pendingWildcard, setPendingWildcard] = useState(false)
  const [error, setError] = useState('')

  if (!question || question.idx !== room.current_index) return <p>Cargando pregunta…</p>

  const isReveal = room.status === 'reveal'
  // En la revelación, last_result indica que el jugador sí participó aunque acabe de quedar K.O.
  const isOut = me.status === 'out' && me.last_result === null
  const isHonor = isOut && room.ko_mode === 'honor'
  const joinedLate = room.question_started_at !== null && me.joined_at > room.question_started_at
  const usedWildcard = pendingWildcard || progress.my_wildcard
  const choice = isHonor ? ghostChoice : (pendingChoice ?? progress.my_choice)
  const hasTime = room.status === 'question' && secondsLeft !== 0
  const canAnswer = hasTime && !joinedLate && choice === null && !usedWildcard && (!isOut || isHonor)

  async function send(action: () => Promise<unknown>, undo: () => void, failure: string) {
    setError('')
    try {
      await action()
      await onAnswered()
    } catch {
      undo()
      setError(failure)
    }
  }

  function answer(selected: number) {
    if (isHonor) {
      setGhostChoice(selected)
      writeSession(ghostKey, String(selected))
      return
    }
    setPendingChoice(selected)
    void send(() => submitAnswer(room.id, room.current_index, selected), () => setPendingChoice(null), 'No se registró tu respuesta.')
  }

  function spendWildcard() {
    setPendingWildcard(true)
    void send(() => playWildcard(room.id, room.current_index), () => setPendingWildcard(false), 'No se pudo usar el comodín.')
  }

  function status(): string {
    if (isReveal) {
      if (me.last_result) return RESULT_TEXT[me.last_result]
      if (isHonor && choice !== null) return choice === room.revealed_correct_index ? 'Habrías acertado' : 'Habrías fallado'
      return isOut ? 'Estás K.O.' : 'Juegas desde la siguiente pregunta'
    }
    if (isHonor) return 'Modo honor · no afecta el resultado'
    if (isOut) return 'Estás K.O.: mira la batalla desde aquí'
    if (joinedLate) return 'Juegas desde la siguiente pregunta'
    if (usedWildcard) return 'Comodín usado · ataque cargado'
    if (choice !== null) return 'Respuesta registrada · ataque cargado'
    return secondsLeft === 0 ? 'Se acabó el tiempo' : 'Elige tu respuesta'
  }

  const isRight = me.last_result === 'crit' || me.last_result === 'hit' || me.last_result === 'wildcard'

  return (
    <>
      <div className="border-4 border-night bg-cream p-3 text-night shadow-[4px_4px_0_#0006]">
        <h1 className="text-lg leading-snug font-extrabold sm:text-2xl">{question.text}</h1>
      </div>
      {secondsLeft !== null && <TimerBar secondsLeft={secondsLeft} total={room.seconds} />}
      {(!isOut || isHonor || isReveal) && (
        <AnswerOptions options={question.options} choice={choice} correctIndex={room.revealed_correct_index}
          disabled={!canAnswer} onAnswer={answer} />
      )}
      {me.wildcards > 0 && canAnswer && !isOut && (
        <button className="btn bg-good shadow-[0_6px_0_#1f7a4f]" onClick={spendWildcard}>★ Usar comodín</button>
      )}
      <div className={isReveal ? `anim-pop border-l-8 bg-panel p-3 ${isRight ? 'border-good' : 'border-bad'}` : 'text-center'}>
        <p aria-live="polite" className={`font-bold ${error ? 'text-bad' : ''}`}>{error || status()}</p>
        {isReveal && <p className="mt-1 text-base">{room.revealed_explanation}</p>}
      </div>
    </>
  )
}
