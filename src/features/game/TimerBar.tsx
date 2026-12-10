const URGENT_SECONDS = 5

export default function TimerBar({ secondsLeft, total }: { secondsLeft: number; total: number }) {
  const isUrgent = secondsLeft <= URGENT_SECONDS
  return (
    <div className="flex items-center gap-3" role="timer" aria-label={`${secondsLeft} segundos`}>
      <div className="h-5 flex-1 border-2 border-cream bg-night">
        <div className={`h-full transition-all duration-300 ease-linear ${isUrgent ? 'bg-bad' : 'bg-gold'}`}
          style={{ width: `${Math.min(100, (100 * secondsLeft) / total)}%` }} />
      </div>
      <strong className={`w-10 text-right font-pixel text-sm ${isUrgent ? 'text-bad' : ''}`}>{secondsLeft}</strong>
    </div>
  )
}
