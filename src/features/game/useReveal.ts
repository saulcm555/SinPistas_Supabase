import { useEffect } from 'react'
import { revealQuestion } from '../../lib/api.ts'
import type { GameState } from '../../lib/types.ts'

const RETRY_MS = 1000

interface RevealOptions {
  game: GameState | undefined
  refresh: () => Promise<void>
  shouldReveal: boolean
  /** Espera antes del primer intento. */
  delayMs?: number
}

/** Pide revelar la pregunta hasta lograrlo. Es seguro repetir: el servidor comprueba el tiempo. */
export function useReveal({ game, refresh, shouldReveal, delayMs = 0 }: RevealOptions) {
  const roomId = game?.room.id
  const index = game?.room.current_index

  useEffect(() => {
    if (!shouldReveal || roomId === undefined || index === undefined) return
    let timer: ReturnType<typeof setTimeout>
    const reveal = () => {
      void revealQuestion(roomId, index).then(refresh, () => undefined)
      timer = setTimeout(reveal, RETRY_MS + delayMs)
    }
    timer = setTimeout(reveal, delayMs)
    return () => clearTimeout(timer)
  }, [shouldReveal, roomId, index, refresh, delayMs])
}
