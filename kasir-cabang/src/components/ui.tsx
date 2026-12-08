import type { ReactNode } from 'react'

export function PageHead({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-4xl font-extrabold md:text-5xl">{title}</h1>
        {sub && <div className="mt-1 text-mute">{sub}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Loading({ label = 'Memuat…' }: { label?: string }) {
  return (
    <div className="grid gap-3" aria-busy="true">
      <p className="text-mute">{label}</p>
      <div className="h-10 w-2/3 animate-pulse rounded-lg bg-panel" />
      <div className="h-48 animate-pulse rounded-xl bg-panel" />
    </div>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="card py-10 text-center">
      <h2 className="text-2xl font-extrabold">{title}</h2>
      {children && <div className="mt-2 text-mute">{children}</div>}
    </div>
  )
}

export function Stat({ label, value, note, accent }: { label: string; value: string; note?: string; accent?: boolean }) {
  return (
    <div className={`border-t-4 pt-2 ${accent ? 'border-brand' : 'border-ink'}`}>
      <div className="text-sm text-mute">{label}</div>
      <div className="display whitespace-nowrap text-3xl font-extrabold md:text-4xl">{value}</div>
      {note && <div className="text-sm text-mute">{note}</div>}
    </div>
  )
}
