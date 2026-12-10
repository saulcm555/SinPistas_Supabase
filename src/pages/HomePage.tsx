import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import PixelSprite from '../features/battle/PixelSprite.tsx'
import { HERO, HERO_COLORS, MONSTER, MONSTER_COLORS } from '../features/battle/sprites.ts'
import { useStartGame, type GameMode } from '../features/game/useStartGame.ts'
import { createAiRoom } from '../lib/api.ts'

const MODES: { id: GameMode; name: string; hint: string }[] = [
  { id: 'room', name: 'Con la sala', hint: 'Todos juegan con un QR' },
  { id: 'solo', name: 'Jugar solo', hint: 'Practica y mira tus aciertos' },
]

export default function HomePage() {
  const navigate = useNavigate()
  const { busy, error, start } = useStartGame()
  const [mode, setMode] = useState<GameMode>('room')
  const [topic, setTopic] = useState('')
  const [code, setCode] = useState('')

  function generate(event: FormEvent) {
    event.preventDefault()
    void start(mode, () => createAiRoom(topic.trim()))
  }

  function join(event: FormEvent) {
    event.preventDefault()
    navigate(`/j/${encodeURIComponent(code.trim().toUpperCase())}`)
  }

  return (
    <main className="mx-auto flex min-h-svh max-w-xl flex-col justify-center gap-6 p-4 py-8 text-lg">
      <header className="text-center">
        <div className="mb-6 flex items-end justify-center gap-10">
          <PixelSprite sprite={HERO} colors={HERO_COLORS} className="anim-bob h-20" />
          <PixelSprite sprite={MONSTER} colors={MONSTER_COLORS.violet} className="anim-bob h-24" />
        </div>
        <h1 className="font-pixel text-3xl text-gold sm:text-4xl">SIN PISTAS</h1>
        <p className="mt-4">La trivia en vivo donde solo gana quien de verdad sabe.</p>
      </header>

      {busy ? (
        <section className="panel space-y-3 text-center" aria-live="polite">
          <p className="heading">Preparando…</p>
          <p>Escribimos las preguntas y descartamos las que delatan la respuesta.</p>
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
