import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { createAiRoom, createFallbackRoom } from '../lib/api.ts'
import PageShell from './PageShell.tsx'

export default function HomePage() {
  const navigate = useNavigate()
  const [topic, setTopic] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function openRoom(create: () => Promise<string>, failure: string) {
    setBusy(true)
    setError('')
    try {
      navigate(`/host/${await create()}`)
    } catch {
      setError(failure)
      setBusy(false)
    }
  }

  function generate(event: FormEvent) {
    event.preventDefault()
    void openRoom(
      () => createAiRoom(topic.trim()),
      'La IA no pudo crear la trivia. Reintenta o usa la trivia de respaldo.',
    )
  }

  function join(event: FormEvent) {
    event.preventDefault()
    navigate(`/j/${encodeURIComponent(code.trim().toUpperCase())}`)
  }

  return (
    <PageShell title="Sin Pistas">
      <p>La trivia en vivo donde solo gana quien de verdad sabe.</p>
      <form onSubmit={generate} className="space-y-3">
        <input className="field" aria-label="Tema de la trivia" placeholder="Tema, por ejemplo: historia de Manta"
          maxLength={80} required pattern=".*\S.*" value={topic} onChange={(e) => setTopic(e.target.value)} />
        <button className="btn w-full" disabled={busy}>{busy ? 'Creando y auditando…' : 'Crear con IA'}</button>
      </form>
      <button className="underline" disabled={busy}
        onClick={() => void openRoom(createFallbackRoom, 'No se pudo crear la sala. Revisa tu conexión.')}>
        Usar la trivia de respaldo
      </button>
      {error && <p role="alert" className="text-bad">{error}</p>}
      <hr className="opacity-30" />
      <form onSubmit={join} className="flex gap-3">
        <input className="field" aria-label="Código de sala" placeholder="Código de sala" required
          pattern=".*\S.*" maxLength={8} value={code} onChange={(e) => setCode(e.target.value)} />
        <button className="btn">Jugar</button>
      </form>
    </PageShell>
  )
}
