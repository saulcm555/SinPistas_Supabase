import type { ReactNode } from 'react'
import { Link } from 'react-router'

interface PageShellProps {
  title?: string
  wide?: boolean
  /** Menos espacio, para que una pregunta quepa en el celular sin desplazarse. */
  compact?: boolean
  children?: ReactNode
}

export default function PageShell({ title, wide = false, compact = false, children }: PageShellProps) {
  return (
    <main className={`mx-auto flex min-h-svh flex-col text-lg ${wide ? 'max-w-5xl' : 'max-w-2xl'} ${compact ? 'gap-3 p-3 pb-6' : 'gap-5 p-4 pb-8'}`}>
      {!compact && <Link to="/" className="self-start py-2 font-pixel text-sm text-gold">SIN PISTAS</Link>}
      {title && <h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>}
      {children}
    </main>
  )
}
