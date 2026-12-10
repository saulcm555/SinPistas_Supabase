import { useEffect, useState } from 'react'
import type { GameState } from '../../lib/types.ts'

/** Segundos restantes según el reloj del servidor; null fuera de una pregunta. */
export function useSecondsLeft(game: GameState | undefined): number | null {
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(timer)
  }, [])

  if (game?.room.status !== 'question' || !game.room.question_started_at) return null
  const deadline = Date.parse(game.room.question_started_at) + game.room.seconds * 1000
  return Math.max(0, Math.ceil((deadline - now - game.clockOffset) / 1000))
}
