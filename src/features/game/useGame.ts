import { useCallback, useEffect, useRef, useState } from 'react'
import { findMyRoom, loadGame, watchRoom } from '../../lib/api.ts'
import type { GameState } from '../../lib/types.ts'

/** Respaldo por si Realtime se corta; con Realtime sano los cambios llegan al instante. */
const POLL_MS = 2500

export function useGame(code: string) {
  const [roomId, setRoomId] = useState<string | null>()
  const [game, setGame] = useState<GameState>()
  const [error, setError] = useState('')
  const latestRequest = useRef(0)

  const findRoom = useCallback(async () => {
    try {
      setRoomId(await findMyRoom(code))
      setError('')
    } catch {
      setError('No se pudo conectar. Revisa tu internet y recarga la página.')
    }
  }, [code])

  const refresh = useCallback(async () => {
    if (!roomId) return
    const request = ++latestRequest.current
    try {
      const next = await loadGame(roomId)
      // Descarta respuestas viejas que llegan después de una más nueva.
      if (request === latestRequest.current) {
        setGame(next)
        setError('')
      }
    } catch {
      setError('Reconectando…')
    }
  }, [roomId])

  useEffect(() => void findRoom(), [findRoom])

  useEffect(() => {
    if (!roomId) return
    void refresh()
    const stopWatching = watchRoom(roomId, () => void refresh())
    const timer = setInterval(() => void refresh(), POLL_MS)
    return () => {
      stopWatching()
      clearInterval(timer)
    }
  }, [roomId, refresh])

  return { game, error, refresh, findRoom, notMember: roomId === null }
}
