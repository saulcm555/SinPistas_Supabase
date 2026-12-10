const LETTERS = ['A', 'B', 'C', 'D']
const COLORS = ['bg-option-a', 'bg-option-b', 'bg-option-c', 'bg-option-d']

interface AnswerOptionsProps {
  options: string[]
  choice: number | null
  correctIndex: number | null
  /** Sin onAnswer las opciones solo se muestran, por ejemplo en el proyector. */
  onAnswer?: (index: number) => void
  disabled?: boolean
}

export default function AnswerOptions({ options, choice, correctIndex, onAnswer, disabled = false }: AnswerOptionsProps) {
  function mark(index: number) {
    if (correctIndex === null) return choice === index ? '●' : ''
    if (index === correctIndex) return '✓'
    return choice === index ? '✗' : ''
  }

  function tone(index: number) {
    if (correctIndex !== null) {
      if (index === correctIndex) return 'bg-good'
      return choice === index ? 'bg-bad' : `${COLORS[index]} opacity-30`
    }
    return choice !== null && choice !== index ? `${COLORS[index]} opacity-40` : COLORS[index]
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {options.map((option, i) => {
        const className = `flex w-full items-center gap-3 border-4 border-night p-4 text-left text-lg font-bold text-night transition ${tone(i)}`
        const content = (
          <>
            <span className="grid size-9 shrink-0 place-items-center bg-night font-pixel text-sm text-cream" aria-hidden>{LETTERS[i]}</span>
            <span className="flex-1">{option}</span>
            <span className="text-2xl" aria-hidden>{mark(i)}</span>
          </>
        )
        return onAnswer ? (
          <button key={option} disabled={disabled} aria-pressed={choice === i} onClick={() => onAnswer(i)}
            className={`${className} enabled:cursor-pointer enabled:shadow-[0_6px_0_#0007] enabled:hover:brightness-110 enabled:active:translate-y-1.5 enabled:active:shadow-none`}>
            {content}
          </button>
        ) : (
          <div key={option} className={className}>{content}</div>
        )
      })}
    </div>
  )
}
