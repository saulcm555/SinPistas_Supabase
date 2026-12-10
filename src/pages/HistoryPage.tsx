import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import ReplayButtons from '../features/history/ReplayButtons.tsx'
import { getHistory } from '../lib/api.ts'
import type { HistoryItem } from '../lib/types.ts'
import PageShell from './PageShell.tsx'

const formatDate = (date: string) =>
  new Date(date).toLocaleString('es-EC', { dateStyle: 'medium', timeStyle: 'short' })

export default function HistoryPage() {
  const [items, setItems] = useState<HistoryItem[]>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    getHistory().then(setItems, () => setFailed(true))
  }, [])

  return (
    <PageShell title="Historial">
      <p>Tus trivias se guardan solas en este navegador. Vuelve a jugarlas o revisa qué respondió cada uno.</p>
      {failed && <p role="alert" className="text-bad">No se pudo cargar el historial. Recarga la página.</p>}
      {!items && !failed && <p>Cargando…</p>}
      {items?.length === 0 && (
        <p className="panel">Todavía no tienes trivias. <Link to="/" className="underline">Crea la primera</Link>.</p>
      )}
      {items?.map((item) => (
        <article key={item.id} className="panel space-y-4">
          <div>
            <h2 className="text-xl font-extrabold">{item.topic}</h2>
            <p className="text-base opacity-80">{formatDate(item.created_at)} · {item.question_count} preguntas</p>
          </div>
          <ReplayButtons quizId={item.id} />
          {item.games.length > 0 && (
            <ul className="space-y-2">
              {item.games.map((game) => (
                <li key={game.room_id}>
                  <Link to={`/historial/${game.room_id}`} className="flex justify-between gap-3 bg-panel-light px-3 py-2 text-base hover:brightness-125">
                    <span>{formatDate(game.played_at)}</span>
                    <span>{game.is_solo ? 'Solo' : `${game.players} jugadores`} · Ver respuestas →</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </article>
      ))}
    </PageShell>
  )
}
