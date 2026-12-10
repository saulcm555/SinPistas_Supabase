import { useEffect, useState } from 'react'
import { getResults } from '../../lib/api.ts'
import type { QuestionResult } from '../../lib/types.ts'

interface FinalAuditProps {
  roomId: string
  /** player: aciertos y errores propios · host: porcentaje de la sala. */
  view: 'player' | 'host'
}

export default function FinalAudit({ roomId, view }: FinalAuditProps) {
  const [results, setResults] = useState<QuestionResult[]>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    getResults(roomId).then(setResults, () => setFailed(true))
  }, [roomId])

  if (failed) return <p role="alert" className="text-bad">No se pudo cargar el resumen. Recarga la página.</p>
  if (!results) return <p>Cargando resumen…</p>

  const right = results.filter((result) => result.mine).length
  const clean = results.filter((result) => result.alerts.length === 0).length
  const isPlayer = view === 'player'

  return (
    <section className="space-y-3">
      {isPlayer && (
        <p className="panel text-center">
          <strong className="block font-pixel text-3xl leading-relaxed text-gold">{right}/{results.length}</strong>
          respuestas correctas
        </p>
      )}
      <h2 className="heading">{isPlayer ? 'Tus respuestas' : 'Auditoría de pistas'}</h2>
      <p>{clean} de {results.length} preguntas sin señales que delaten la respuesta.</p>
      {results.map((result) => (
        <article key={result.text} className={`border-l-8 bg-panel p-4 ${!isPlayer ? 'border-option-a' : result.mine ? 'border-good' : 'border-bad'}`}>
          {isPlayer && (
            <p className={`text-sm font-bold ${result.mine ? 'text-good' : 'text-bad'}`}>
              {result.my_wildcard ? '★ Comodín usado' : result.mine ? '✓ Correcta' : result.mine === null ? '✗ Sin responder' : '✗ Incorrecta'}
            </p>
          )}
          <p className="font-bold">{result.text}</p>
          <p className="text-good">{result.correct}</p>
          <p className="text-sm opacity-80">{result.explanation}</p>
          <p className={`mt-2 text-sm ${result.alerts.length ? 'text-gold' : 'opacity-80'}`}>
            {result.alerts.length ? `⚠ ${result.alerts.join(' · ')}` : '✓ Sin pistas'}
            {!isPlayer && result.accuracy !== null && ` · ${result.accuracy} % acertó`}
          </p>
        </article>
      ))}
    </section>
  )
}
