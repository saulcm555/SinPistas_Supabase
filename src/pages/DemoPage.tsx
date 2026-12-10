import { useState } from 'react'
import BattleScene, { type BattleResult } from '../features/battle/BattleScene.tsx'
import HeroPicker from '../features/battle/HeroPicker.tsx'
import { loadHero } from '../features/battle/heroes.ts'
import type { Palette, Room } from '../lib/types.ts'
import PageShell from './PageShell.tsx'

const MONSTERS: Record<Palette, Room['monster']> = {
  violet: { name: 'Abisalón', taunt: '', palette: 'violet' },
  emerald: { name: 'Hojatuga', taunt: '', palette: 'emerald' },
  amber: { name: 'Rey Púas', taunt: '', palette: 'amber' },
  crimson: { name: 'Pirodraco', taunt: '', palette: 'crimson' },
}
const ACTIONS: { result: BattleResult; label: string; damage: number; hearts: number }[] = [
  { result: 'crit', label: 'Crítico', damage: 30, hearts: 0 },
  { result: 'hit', label: 'Acierto', damage: 20, hearts: 0 },
  { result: 'wildcard', label: 'Comodín', damage: 20, hearts: 0 },
  { result: 'miss', label: 'Fallo', damage: 0, hearts: 1 },
  { result: 'timeout', label: 'Sin tiempo', damage: 0, hearts: 1 },
]
const MAX_HEARTS = 3
const INITIAL = { eventId: 0, hp: 100, hearts: MAX_HEARTS, result: null as BattleResult | null }

export default function DemoPage() {
  const [palette, setPalette] = useState<Palette>('violet')
  const [hero, setHero] = useState(loadHero)
  const [battle, setBattle] = useState(INITIAL)

  function play({ result, damage, hearts }: (typeof ACTIONS)[number]) {
    setBattle((previous) => ({
      eventId: previous.eventId + 1,
      hp: Math.max(0, previous.hp - damage),
      hearts: Math.max(0, previous.hearts - hearts),
      result,
    }))
  }

  return (
    <PageShell title="Demo de batalla">
      <BattleScene sceneId="demo" eventId={battle.eventId} monster={MONSTERS[palette]} monsterHp={battle.hp} result={battle.result}
        hero={{
          id: hero, name: 'Tú', hearts: { now: battle.hearts, max: MAX_HEARTS }, isOut: battle.hearts === 0,
          wildcard: { isReady: battle.result === 'crit', fastCount: 1, needed: 3 },
        }} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {ACTIONS.map((action) => <button key={action.result} className="btn" onClick={() => play(action)}>{action.label}</button>)}
        <button className="btn btn-secondary" onClick={() => setBattle({ ...INITIAL, eventId: battle.eventId + 1 })}>Reiniciar</button>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(Object.keys(MONSTERS) as Palette[]).map((id) => (
          <button key={id} aria-pressed={palette === id} onClick={() => setPalette(id)}
            className={`cursor-pointer border-4 p-2 font-semibold ${palette === id ? 'border-gold' : 'border-panel-light'}`}>
            {MONSTERS[id].name}
          </button>
        ))}
      </div>
      <HeroPicker value={hero} onChange={setHero} />
    </PageShell>
  )
}
