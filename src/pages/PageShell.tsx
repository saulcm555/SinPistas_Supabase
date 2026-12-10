import type { ReactNode } from 'react'

export default function PageShell({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-svh max-w-2xl flex-col justify-center gap-5 p-5 text-lg">
      <h1 className="text-3xl font-bold">{title}</h1>
      {children}
    </main>
  )
}
