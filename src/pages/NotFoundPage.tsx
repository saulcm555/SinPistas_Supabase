import { Link } from 'react-router'
import PageShell from './PageShell.tsx'

export default function NotFoundPage() {
  return (
    <PageShell title="Página no encontrada">
      <Link to="/" className="underline">Volver al inicio</Link>
    </PageShell>
  )
}
