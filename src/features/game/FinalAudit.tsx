import { useEffect, useState } from 'react'
import { getResults } from '../../lib/api.ts'
import type { QuestionResult } from '../../lib/types.ts'

export default function FinalAudit({ roomId, onlyMistakes = false }: { roomId: string; onlyMistakes?: boolean }) {
  const [results, setResults] = useState<QuestionResult[]>([])

  useEffect(() => {
    getResults(roomId).then(setResults, () => setResults([]))
  }, [roomId])

  const clean = results.filter((result) => result.alerts.length === 0).length
  const shown = onlyMistakes ? results.filter((result) => !result.mine) : results

  return (
    <section className="space-y-3">
      <h2 className="text-2xl font-bold">{onlyMistakes ? 'Para repasar' : 'Auditoría de pistas'}</h2>
      {!onlyMistakes && <p>{clean} de {results.length} preguntas sin señales de pista.</p>}
      {onlyMistakes && results.length > 0 && shown.length === 0 && <p>¡Acertaste todas!</p>}
      {shown.map((result) => (
        <article key={result.text} className="rounded-lg bg-panel p-4">
          <p className="font-bold">{result.text}</p>
          <p className="text-good">{result.correct}</p>
          <p className="text-sm opacity-80">{result.explanation}</p>
          {!onlyMistakes && (
            <p className="mt-2 text-sm">
              {result.alerts.length ? `⚠ ${result.alerts.join(' · ')}` : '✓ Sin pistas'}
              {result.accuracy !== null && ` · ${result.accuracy} % acertó`}
            </p>
          )}
        </article>
      ))}
    </section>
  )
}
