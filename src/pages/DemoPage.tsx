import { useState } from 'react'
import BattleScene, { type BattleResult } from '../features/battle/BattleScene.tsx'
import PageShell from './PageShell.tsx'

const MONSTER = { name: 'Rey Atún', taunt: '¡Nadie cruza mi mar!', palette: 'violet' } as const
const ACTIONS: { result: BattleResult; label: string; damage: number }[] = [
  { result: 'crit', label: 'Crítico', damage: 25 },
  { result: 'hit', label: 'Acierto', damage: 15 },
  { result: 'miss', label: 'Fallo', damage: 0 },
  { result: 'timeout', label: 'Sin tiempo', damage: 0 },
]
const INITIAL = { eventId: 0, hp: 100, result: null as BattleResult | null }

export default function DemoPage() {
  const [battle, setBattle] = useState(INITIAL)

  return (
    <PageShell title="Demo de batalla">
      <BattleScene eventId={battle.eventId} monster={MONSTER} monsterHp={battle.hp} result={battle.result} />
      <div className="grid grid-cols-2 gap-3">
        {ACTIONS.map(({ result, label, damage }) => (
          <button key={result} className="btn"
            onClick={() => setBattle(({ eventId, hp }) => ({ eventId: eventId + 1, hp: Math.max(0, hp - damage), result }))}>
            {label}
          </button>
        ))}
      </div>
      <button className="btn btn-secondary" onClick={() => setBattle(INITIAL)}>Reiniciar</button>
    </PageShell>
  )
}
