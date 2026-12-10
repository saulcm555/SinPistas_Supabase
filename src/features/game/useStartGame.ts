import { useState } from 'react'
import { useNavigate } from 'react-router'
import { FriendlyError, startSoloGame } from '../../lib/api.ts'

export type GameMode = 'room' | 'solo'

/** Crea una sala con createRoom y lleva al usuario a jugarla en el modo elegido. */
export function useStartGame() {
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function start(mode: GameMode, createRoom: () => Promise<string>) {
    setBusy(true)
    setError('')
    try {
      const code = await createRoom()
      if (mode === 'solo') await startSoloGame(code)
      navigate(mode === 'solo' ? `/j/${code}` : `/host/${code}`)
    } catch (failure) {
      setError(failure instanceof FriendlyError ? failure.message : 'No se pudo crear la partida. Inténtalo otra vez.')
    } finally {
      setBusy(false)
    }
  }

  return { busy, error, start }
}
