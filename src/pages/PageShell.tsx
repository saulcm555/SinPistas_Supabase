import type { ReactNode } from 'react'
import { Link } from 'react-router'

interface PageShellProps {
  title?: string
  wide?: boolean
  children?: ReactNode
}

export default function PageShell({ title, wide = false, children }: PageShellProps) {
  return (
    <main className={`mx-auto flex min-h-svh flex-col gap-5 p-4 pb-8 text-lg ${wide ? 'max-w-5xl' : 'max-w-2xl'}`}>
      <Link to="/" className="self-start py-2 font-pixel text-sm text-gold">SIN PISTAS</Link>
      {title && <h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>}
      {children}
    </main>
  )
}
