import { useEffect, useRef } from 'react'
import type { Palette } from '../../lib/types.ts'

const SPRITE = [
  '..X......X..',
  '...X....X...',
  '..XXXXXXXX..',
  '.XXoXXXXoXX.',
  'XXXoXXXXoXXX',
  'XXXXXXXXXXXX',
  'X.XXwwwwXX.X',
  'X.X.w..w.X.X',
  '...XX..XX...',
]
const COLORS: Record<Palette, string> = {
  emerald: '#34d399',
  violet: '#a78bfa',
  amber: '#fbbf24',
  crimson: '#f43f5e',
}
const DETAIL_COLORS: Record<string, string> = { o: '#0b1026', w: '#f4ead5' }

interface BattleSceneProps {
  eventId: number
  monster: { name: string; taunt: string; palette: Palette }
  monsterHp: number
  isHit: boolean
}

export default function BattleScene({ eventId, monster, monsterHp, isHit }: BattleSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const hp = Math.ceil(monsterHp)

  useEffect(() => {
    const context = canvasRef.current?.getContext('2d')
    if (!context) return
    context.clearRect(0, 0, SPRITE[0].length, SPRITE.length)
    SPRITE.forEach((row, y) =>
      [...row].forEach((cell, x) => {
        if (cell === '.') return
        context.fillStyle = DETAIL_COLORS[cell] ?? COLORS[monster.palette] ?? COLORS.violet
        context.fillRect(x, y, 1, 1)
      }),
    )
  }, [monster.palette, eventId])

  return (
    <section className="flex items-center gap-4 rounded-lg border-2 border-cream p-3">
      <canvas
        key={eventId}
        ref={canvasRef}
        width={SPRITE[0].length}
        height={SPRITE.length}
        className={`w-20 [image-rendering:pixelated] ${isHit ? 'battle-shake' : ''} ${hp === 0 ? 'rotate-180 opacity-40' : ''}`}
        aria-hidden
      />
      <div className="flex-1">
        <p className="font-bold">{monster.name}</p>
        <p className="text-sm opacity-80">{hp === 0 ? '¡Derrotado!' : monster.taunt}</p>
        <div className="mt-2 h-3 overflow-hidden rounded bg-panel">
          <div className="h-full bg-bad transition-all duration-700" style={{ width: `${hp}%` }} />
        </div>
        <p className="text-sm">{hp} / 100</p>
      </div>
    </section>
  )
}
