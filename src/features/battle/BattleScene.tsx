import type { Palette, Player } from '../../lib/types.ts'
import PixelSprite from './PixelSprite.tsx'
import { HERO, HERO_COLORS, MONSTER, MONSTER_COLORS } from './sprites.ts'

export type BattleResult = NonNullable<Player['last_result']>

interface BattleSceneProps {
  /** Cambia en cada revelación para repetir la animación. */
  eventId: number
  monster: { name: string; taunt: string; palette: Palette }
  monsterHp: number
  result: BattleResult | null
}

const HIT_LABEL: Record<BattleResult, string> = {
  crit: '¡Crítico!',
  hit: '¡Golpe!',
  miss: '¡Fallo!',
  timeout: '¡Tarde!',
}
const LOW_HP = 30

export default function BattleScene({ eventId, monster, monsterHp, result }: BattleSceneProps) {
  const hp = Math.ceil(monsterHp)
  const isDefeated = hp === 0
  const heroAttacks = result === 'crit' || result === 'hit'
  const heroAnimation = result === null ? 'anim-bob' : heroAttacks ? 'anim-lunge-right' : 'anim-shake'
  const monsterAnimation = result === null ? 'anim-bob' : heroAttacks ? 'anim-shake' : 'anim-lunge-left'

  return (
    <section className="panel p-3 sm:p-4" aria-label={`Batalla contra ${monster.name}`}>
      <div className="mb-3 flex items-center gap-3">
        <p className="min-w-0 flex-1 truncate font-pixel text-xs">{monster.name}</p>
        <div className="h-4 w-2/5 border-2 border-cream bg-night">
          <div className={`h-full transition-all duration-700 ${hp > LOW_HP ? 'bg-good' : 'bg-bad'}`} style={{ width: `${hp}%` }} />
        </div>
        <p className="w-9 text-right font-pixel text-xs">{hp}</p>
      </div>
      <div key={eventId} className="flex items-end justify-between px-4">
        <PixelSprite sprite={HERO} colors={HERO_COLORS} className={`h-16 sm:h-20 ${heroAnimation}`} />
        {result ? (
          <p className={`anim-pop self-center font-pixel text-sm sm:text-base ${heroAttacks ? 'text-gold' : 'text-bad'}`}>
            {HIT_LABEL[result]}
          </p>
        ) : (
          <p className="max-w-[45%] self-center text-center text-sm italic opacity-80">
            {isDefeated ? '¡Derrotado!' : `“${monster.taunt}”`}
          </p>
        )}
        <div className={isDefeated ? 'rotate-180 opacity-40' : ''}>
          <PixelSprite sprite={MONSTER} colors={MONSTER_COLORS[monster.palette] ?? MONSTER_COLORS.violet}
            className={`h-16 sm:h-20 ${isDefeated ? '' : monsterAnimation}`} />
        </div>
      </div>
    </section>
  )
}
