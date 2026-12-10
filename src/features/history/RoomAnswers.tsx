import { useEffect, useState } from 'react'
import { getGameReport } from '../../lib/api.ts'
import type { GameReport } from '../../lib/types.ts'
import PlayerAnswers from './PlayerAnswers.tsx'

/** Carga y muestra las respuestas de una partida terminada; solo funciona para su anfitrión. */
export default function RoomAnswers({ roomId }: { roomId: string }) {
  const [report, setReport] = useState<GameReport | null>()

  useEffect(() => {
    getGameReport(roomId).then(setReport, () => setReport(null))
  }, [roomId])

  if (report === undefined) return <p>Cargando respuestas…</p>
  if (report === null) return <p role="alert" className="text-bad">No se pudieron cargar las respuestas.</p>
  return <PlayerAnswers report={report} />
}
