import type { Player } from '../../lib/types.ts'

export default function Ranking({ players, limit = 10 }: { players: Player[]; limit?: number }) {
  return (
    <ol className="space-y-2">
      {players.slice(0, limit).map((player, index) => (
        <li key={player.id} className="flex justify-between rounded-lg bg-panel px-4 py-2">
          <span>
            {index + 1}. {player.nickname}
            {player.status === 'out' && ' · K.O.'}
          </span>
          <strong>{player.score}</strong>
        </li>
      ))}
    </ol>
  )
}
