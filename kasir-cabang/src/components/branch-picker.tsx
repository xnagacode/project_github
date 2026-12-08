'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import type { Branch } from '@/lib/types'

/** Pilihan cabang untuk owner; mengubah ?cabang=KODE di URL. */
export function BranchPicker({ branches, current, allowAll = false }: { branches: Branch[]; current: string; allowAll?: boolean }) {
  const router = useRouter()
  const path = usePathname()
  const params = useSearchParams()
  if (branches.length < 2 && !allowAll) return null
  const go = (code: string) => {
    const p = new URLSearchParams(params.toString())
    if (code) p.set('cabang', code)
    else p.delete('cabang')
    router.push(`${path}?${p.toString()}`)
  }
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Pilih cabang">
      {allowAll && (
        <button type="button" className="chip" aria-pressed={current === ''} onClick={() => go('')}>
          Semua cabang
        </button>
      )}
      {branches.map((b) => (
        <button key={b.id} type="button" className="chip" aria-pressed={current === b.code} onClick={() => go(b.code)}>
          {b.name}
        </button>
      ))}
    </div>
  )
}
