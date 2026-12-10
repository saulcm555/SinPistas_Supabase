import { useState } from 'react'
import { nextQuestion } from '../../lib/api.ts'
import type { GameState } from '../../lib/types.ts'
import { useReveal } from './useReveal.ts'

interface HostControlsOptions {
  game: GameState | undefined
  secondsLeft: number | null
  refresh: () => Promise<void>
  enabled: boolean
}

/** Conduce la partida: revela al agotarse el tiempo o cuando todos respondieron, y avanza de pregunta. */
export function useHostControls({ game, secondsLeft, refresh, enabled }: HostControlsOptions) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const roomId = game?.room.id
  const index = game?.room.current_index
  const everyoneAnswered = game !== undefined && game.progress.participants > 0 && game.progress.answers >= game.progress.participants
  const shouldReveal = enabled && secondsLeft !== null && (secondsLeft === 0 || everyoneAnswered)

  useReveal({ game, refresh, shouldReveal })

  async function act(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await action()
      await refresh()
    } catch {
      setError('No se pudo continuar. Inténtalo otra vez.')
    } finally {
      setBusy(false)
    }
  }

  async function next() {
    if (roomId === undefined || index === undefined) return
    await act(() => nextQuestion(roomId, index))
  }

  return { busy, error, act, next }
}
