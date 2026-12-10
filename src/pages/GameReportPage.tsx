import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import Ranking from '../features/game/Ranking.tsx'
import PlayerAnswers from '../features/history/PlayerAnswers.tsx'
import ReplayButtons from '../features/history/ReplayButtons.tsx'
import { getGameReport } from '../lib/api.ts'
import type { GameReport } from '../lib/types.ts'
import PageShell from './PageShell.tsx'

export default function GameReportPage({ roomId }: { roomId: string }) {
  const [report, setReport] = useState<GameReport | null>()

  useEffect(() => {
    getGameReport(roomId).then(setReport, () => setReport(null))
  }, [roomId])

  if (report === undefined) return <PageShell title="Cargando…" />
  if (report === null) return <PageShell title="No se encontró la partida" />

  return (
    <PageShell title={report.topic}>
      <Link to="/historial" className="underline">← Historial</Link>
      <Ranking players={report.players} limit={report.players.length} />
      <PlayerAnswers report={report} />
      {report.quiz_id && <ReplayButtons quizId={report.quiz_id} />}
    </PageShell>
  )
}
