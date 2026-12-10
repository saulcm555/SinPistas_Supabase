import type { RankedPlayer } from '../../lib/types.ts'

const MEDAL_COLORS = ['bg-gold', 'bg-[#cfd8e3]', 'bg-[#e0965a]']

export default function Ranking({ players, limit = 10 }: { players: RankedPlayer[]; limit?: number }) {
  return (
    <ol className="space-y-2">
      {players.slice(0, limit).map((player, index) => (
        <li key={player.id} className="flex items-center gap-3 bg-panel-light px-3 py-2">
          <span className={`grid size-8 place-items-center font-extrabold text-night ${MEDAL_COLORS[index] ?? 'bg-cream/60'}`}>{index + 1}</span>
          <span className="min-w-0 flex-1 truncate font-semibold">
            {player.nickname}
            {player.status === 'out' && <span className="ml-2 text-sm text-bad">K.O.</span>}
          </span>
          <strong className="font-pixel text-sm">{player.score}</strong>
        </li>
      ))}
    </ol>
  )
}
