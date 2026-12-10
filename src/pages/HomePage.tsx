import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { DEFAULT_QUESTIONS, DEFAULT_SECONDS, MAX_QUESTIONS, MIN_QUESTIONS, SECONDS_OPTIONS } from '../domain/rules.ts'
import BattleScene from '../features/battle/BattleScene.tsx'
import HeroPicker from '../features/battle/HeroPicker.tsx'
import { loadHero, saveHero, type HeroId } from '../features/battle/heroes.ts'
import { useStartGame, type GameMode } from '../features/game/useStartGame.ts'
import { createAiRoom } from '../lib/api.ts'

const MODES: { id: GameMode; name: string; hint: string }[] = [
  { id: 'room', name: 'Con la sala', hint: 'Todos juegan con un QR' },
  { id: 'solo', name: 'Jugar solo', hint: 'Practica y mira tus aciertos' },
]
const COVER_MONSTER = { name: 'Pirodraco', taunt: '', palette: 'crimson' } as const

export default function HomePage() {
  const navigate = useNavigate()
  const { busy, error, start } = useStartGame()
  const [mode, setMode] = useState<GameMode>('room')
  const [topic, setTopic] = useState('')
  const [count, setCount] = useState(DEFAULT_QUESTIONS)
  const [seconds, setSeconds] = useState(DEFAULT_SECONDS)
  const [hero, setHero] = useState(loadHero)
  const [code, setCode] = useState('')

  function chooseHero(id: HeroId) {
    setHero(id)
    saveHero(id)
  }

  function generate(event: FormEvent) {
    event.preventDefault()
    void start(mode, () => createAiRoom({ topic: topic.trim(), count, seconds }))
  }

  function join(event: FormEvent) {
    event.preventDefault()
    navigate(`/j/${encodeURIComponent(code.trim().toUpperCase())}`)
  }

  return (
    <main className="mx-auto flex min-h-svh max-w-xl flex-col justify-center gap-6 p-4 py-8 text-lg">
      <header className="space-y-4 text-center">
        <h1 className="font-pixel text-3xl text-gold sm:text-4xl">SIN PISTAS</h1>
        <p>La trivia en vivo donde solo gana quien de verdad sabe.</p>
        <BattleScene sceneId="home" eventId={0} monster={COVER_MONSTER} monsterHp={100} result={null}
          hero={{ id: hero, name: 'Tú', hearts: { now: 3, max: 3 } }} />
      </header>

      {busy ? (
        <section className="panel space-y-3 text-center" aria-live="polite">
          <p className="heading">Preparando…</p>
          <p>Escribimos las preguntas, revisamos que sean ciertas y descartamos las que delatan la respuesta.</p>
        </section>
      ) : (
        <>
          <section className="panel space-y-4">
            <div className="grid grid-cols-2 gap-3" role="group" aria-label="Modo de juego">
              {MODES.map(({ id, name, hint }) => (
                <button key={id} aria-pressed={mode === id} onClick={() => setMode(id)}
                  className={`cursor-pointer border-4 p-3 text-left ${mode === id ? 'border-gold bg-gold text-night' : 'border-panel-light bg-panel-light'}`}>
                  <strong className="block">{name}</strong>
                  <span className="text-sm">{hint}</span>
                </button>
              ))}
            </div>
            <form onSubmit={generate} className="space-y-4">
              <input className="field" aria-label="Tema de la trivia" placeholder="Tema, por ejemplo: historia de Manta"
                maxLength={80} required pattern=".*\S.*" value={topic} onChange={(e) => setTopic(e.target.value)} />
              <details>
                <summary className="cursor-pointer font-bold">Personalizar</summary>
                <div className="mt-4 space-y-4">
                  <label className="block">
                    Preguntas: <strong>{count}</strong>
                    <input type="range" className="mt-2 w-full accent-gold" min={MIN_QUESTIONS} max={MAX_QUESTIONS} value={count}
                      onChange={(e) => setCount(Number(e.target.value))} />
                  </label>
                  <label className="block">
                    Tiempo por pregunta
                    <select className="field mt-2" value={seconds} onChange={(e) => setSeconds(Number(e.target.value))}>
                      {SECONDS_OPTIONS.map((option) => <option key={option} value={option}>{option} segundos</option>)}
                    </select>
                  </label>
                  <p>Tu héroe</p>
                  <HeroPicker value={hero} onChange={chooseHero} />
                  {mode === 'room' && <p className="text-sm opacity-80">Corazones, comodín y K.O. se eligen en la sala, antes de empezar.</p>}
                </div>
              </details>
              <button className="btn w-full">{mode === 'solo' ? 'Crear y jugar' : 'Crear sala con IA'}</button>
            </form>
            {error && <p role="alert" className="text-bad">{error}</p>}
          </section>

          <form onSubmit={join} className="flex gap-3">
            <input className="field min-w-0 uppercase placeholder:normal-case" aria-label="Código de sala"
              placeholder="¿Tienes un código?" required pattern=".*\S.*" maxLength={8} value={code}
              onChange={(e) => setCode(e.target.value)} />
            <button className="btn btn-secondary">Entrar</button>
          </form>
          <Link to="/historial" className="text-center underline">Ver mi historial</Link>
        </>
      )}
    </main>
  )
}
