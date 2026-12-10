import { useEffect, useState, type CSSProperties } from 'react'
import { readSession, writeSession } from '../../lib/storage.ts'
import type { Player, Room } from '../../lib/types.ts'
import './battle.css'
import HeartRow from './HeartRow.tsx'
import { heroImage, type HeroId } from './heroes.ts'
import { monsterImage } from './monsters.ts'
import PixelSprite from './PixelSprite.tsx'
import { SCENERY } from './scenery.ts'

export type BattleResult = NonNullable<Player['last_result']>

export interface HeroStatus {
  id: HeroId
  name: string
  /** Sin corazones cuando la sala no elimina jugadores. */
  hearts?: { now: number; max: number }
  wildcard?: { isReady: boolean; fastCount: number; needed: number }
  isOut?: boolean
}

interface BattleSceneProps {
  /** Distingue las partidas para no repetir una animación al recargar. */
  sceneId: string
  /** Aumenta en cada revelación. */
  eventId: number
  monster: Room['monster']
  monsterHp: number
  result: BattleResult | null
  hero: HeroStatus
  isCharging?: boolean
  /** Resumen de la ronda, para la pantalla del anfitrión. */
  summary?: string
}

const SHOUT: Record<BattleResult, string> = {
  crit: '¡CRÍTICO!',
  hit: '¡GOLPE!',
  wildcard: '¡COMODÍN!',
  miss: '¡FALLO!',
  timeout: '¡TARDE!',
}
const POWER_COLOR: Record<BattleResult, string> = {
  crit: '#ffcb3d',
  hit: '#5b9dff',
  wildcard: '#4ade80',
  miss: '#c94bd8',
  timeout: '#ff4d4d',
}
const HERO_WINS: ReadonlySet<BattleResult> = new Set(['crit', 'hit', 'wildcard'])
const STRONG: ReadonlySet<BattleResult> = new Set(['crit', 'timeout', 'wildcard'])

const hpColor = (hp: number) => (hp > 50 ? 'bg-[#2fb85a]' : hp > 20 ? 'bg-[#f0a51c]' : 'bg-[#e8424f]')

/** true solo la primera vez que este dispositivo ve el evento: recargar no repite el ataque. */
function useIsNewEvent(sceneId: string, eventId: number): boolean {
  const key = `battle:${sceneId}`
  const [isNew] = useState(() => readSession(key) !== String(eventId))
  useEffect(() => writeSession(key, String(eventId)), [key, eventId])
  return isNew
}

export default function BattleScene(props: BattleSceneProps) {
  const { monster, hero, monsterHp, summary } = props
  const hp = Math.ceil(monsterHp)

  return (
    <section className={`battle-scene ${props.result ? 'is-animated' : ''}`} aria-label={`Batalla contra ${monster.name}`}>
      <PixelSprite image={SCENERY} />
      <BattleStage key={props.eventId} {...props} />

      <div className="battle-hud battle-hud-monster">
        <p className="truncate">{monster.name}</p>
        <div className="mt-1 flex items-center gap-2">
          <div className="h-[1em] flex-1 border-2 border-night bg-[#6b6353]">
            <div className={`battle-hp h-full ${hpColor(hp)}`} style={{ width: `${hp}%` }} />
          </div>
          <span>{hp}</span>
        </div>
      </div>

      <div className="battle-hud battle-hud-hero">
        <div className="flex justify-between gap-2">
          <span className="truncate">{hero.name}</span>
          {hero.wildcard && (
            <span className="shrink-0" aria-label={hero.wildcard.isReady ? 'Comodín listo' : `Comodín: ${hero.wildcard.fastCount} de ${hero.wildcard.needed}`}>
              {hero.wildcard.isReady ? '★ LISTO' : `★${hero.wildcard.fastCount}/${hero.wildcard.needed}`}
            </span>
          )}
        </div>
        {hero.hearts && <div className="mt-1"><HeartRow hearts={hero.hearts.now} max={hero.hearts.max} /></div>}
        {summary && <p className="mt-1">{summary}</p>}
      </div>
    </section>
  )
}

/** Personajes y efectos. Se vuelve a montar en cada revelación para reiniciar las animaciones. */
function BattleStage({ sceneId, eventId, monster, monsterHp, result, hero, isCharging = false }: BattleSceneProps) {
  const isNew = useIsNewEvent(sceneId, eventId)
  const attack = isNew ? result : null
  const isDefeated = Math.ceil(monsterHp) === 0
  const heroWins = attack !== null && HERO_WINS.has(attack)
  const turn = attack === null ? '' : heroWins ? 'hero-attacks' : 'monster-attacks'
  const monsterState = isDefeated ? (attack ? 'battle-faints' : 'is-defeated') : ''

  return (
    <div className={`battle-layer ${turn}`} style={{ '--power': POWER_COLOR[attack ?? 'hit'] } as CSSProperties}>
      <div className={`battle-monster ${monsterState}`}>
        <div className={isDefeated ? '' : 'battle-idle'}><PixelSprite image={monsterImage(monster.palette)} /></div>
      </div>
      <div className="battle-hero">
        <div className={`${isCharging ? 'battle-charging' : ''} ${hero.isOut ? 'is-out' : ''}`}>
          <PixelSprite image={heroImage(hero.id)} />
        </div>
      </div>
      {attack && (
        <>
          <div className="battle-projectile" />
          <div className={`battle-burst ${heroWins ? 'battle-burst-monster' : 'battle-burst-hero'}`} />
          {STRONG.has(attack) && <div className="battle-flash" />}
          <p className="battle-shout">{SHOUT[attack]}</p>
        </>
      )}
    </div>
  )
}
