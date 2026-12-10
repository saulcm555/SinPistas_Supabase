import type { GameReport } from '../../lib/types.ts'

/** Qué respondió cada jugador, pregunta por pregunta. */
export default function PlayerAnswers({ report }: { report: GameReport }) {
  return (
    <section className="space-y-3">
      <h2 className="heading">Respuestas de la sala</h2>
      {report.questions.map((question, index) => {
        const right = question.answers.filter((answer) => answer.is_correct).length
        return (
          <details key={question.text} className="border-l-8 border-option-a bg-panel p-4" open={index === 0}>
            <summary className="cursor-pointer font-bold">
              {question.text}
              <span className="ml-2 text-good">{right}/{question.answers.length} acertaron</span>
            </summary>
            <p className="mt-2 text-good">Correcta: {question.correct}</p>
            <ul className="mt-2 space-y-1 text-base">
              {question.answers.map((answer) => (
                <li key={answer.player_id} className="flex justify-between gap-3 bg-panel-light px-3 py-2">
                  <span className="truncate font-semibold">{answer.nickname}</span>
                  <span className={answer.is_correct ? 'text-good' : 'text-bad'}>
                    {answer.is_correct ? '✓' : '✗'} {answer.choice ?? 'No respondió'}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )
      })}
    </section>
  )
}
