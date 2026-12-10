import { useState } from 'react'
import BattleScene from '../features/battle/BattleScene.tsx'
import PageShell from './PageShell.tsx'

const DEMO_MONSTER = { name: 'Rey Atún', taunt: '¡Nadie cruza mi mar!', palette: 'violet' } as const
const DEMO_DAMAGE = 20

export default function DemoPage() {
  const [hits, setHits] = useState(0)

  return (
    <PageShell title="Demo de batalla">
      <BattleScene
        eventId={hits}
        monster={DEMO_MONSTER}
        monsterHp={Math.max(0, 100 - hits * DEMO_DAMAGE)}
        isHit={hits > 0}
      />
      <button className="btn" onClick={() => setHits(hits + 1)}>Atacar</button>
      <button className="underline" onClick={() => setHits(0)}>Reiniciar</button>
    </PageShell>
  )
}
