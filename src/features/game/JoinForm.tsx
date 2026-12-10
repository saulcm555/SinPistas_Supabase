import { useState, type FormEvent } from 'react'
import { joinRoom } from '../../lib/api.ts'
import HeroPicker from '../battle/HeroPicker.tsx'
import { loadHero, saveHero, type HeroId } from '../battle/heroes.ts'

export default function JoinForm({ code, onJoined }: { code: string; onJoined: () => Promise<void> }) {
  const [nickname, setNickname] = useState('')
  const [hero, setHero] = useState(loadHero)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  function chooseHero(id: HeroId) {
    setHero(id)
    saveHero(id)
  }

  async function join(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await joinRoom(code, nickname)
      await onJoined()
    } catch {
      setError('No se pudo unir a la sala. Revisa el código.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={join} className="panel my-auto space-y-4">
      <h1 className="heading">Sala {code.toUpperCase()}</h1>
      <input className="field" aria-label="Tu apodo" placeholder="Tu apodo" maxLength={16} required pattern=".*\S.*"
        value={nickname} onChange={(e) => setNickname(e.target.value)} />
      <p className="font-bold">Elige tu héroe</p>
      <HeroPicker value={hero} onChange={chooseHero} />
      <p className="text-sm opacity-80">
        La sala verá tu apodo y tus puntos. Al terminar, el anfitrión también verá tus respuestas.
      </p>
      <button className="btn w-full" disabled={busy}>{busy ? 'Entrando…' : 'Entrar a jugar'}</button>
      {error && <p role="alert" className="text-bad">{error}</p>}
    </form>
  )
}
