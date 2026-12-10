import { useCallback, useEffect, useRef, useState } from 'react'
import { findMyRoom, loadGame, watchRoom } from '../../lib/api.ts'
import type { GameState } from '../../lib/types.ts'

/** Respaldo por si Realtime se corta; con Realtime sano los cambios llegan al instante. */
const POLL_MS = 2500

export function useGame(code: string) {
  const [roomId, setRoomId] = useState<string | null>()
  const [game, setGame] = useState<GameState>()
  const [error, setError] = useState('')
  const isLoading = useRef(false)
  const needsReload = useRef(false)

  const findRoom = useCallback(async () => {
    try {
      setRoomId(await findMyRoom(code))
      setError('')
    } catch {
      setError('No se pudo conectar. Revisa tu internet y recarga la página.')
    }
  }, [code])

  /** Una carga a la vez: con red lenta, los avisos se juntan en una sola recarga posterior. */
  const refresh = useCallback(async () => {
    if (!roomId) return
    needsReload.current = true
    if (isLoading.current) return
    isLoading.current = true
    while (needsReload.current) {
      needsReload.current = false
      try {
        setGame(await loadGame(roomId))
        setError('')
      } catch {
        setError('Reconectando…')
      }
    }
    isLoading.current = false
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
