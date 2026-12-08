'use client'

import { useActionState, useState } from 'react'
import type { Branch, Profile } from '@/lib/types'
import { createEmployee, updateEmployee, type EmpState } from './actions'

export function NewEmployeeForm({ branches }: { branches: Branch[] }) {
  const [state, action, pending] = useActionState<EmpState, FormData>(createEmployee, {})
  const [role, setRole] = useState('kasir')
  return (
    <form action={action} key={state.ok ? state.n : 'f'} className="card grid gap-4 sm:grid-cols-2">
      <h2 className="text-2xl font-extrabold sm:col-span-2">Tambah karyawan</h2>
      <label className="label">Nama lengkap<input className="input" name="full_name" id="e-name" required /></label>
      <label className="label">
        Username
        <input className="input" name="username" id="e-username" required autoCapitalize="none" placeholder="mis. rina.aceh" />
        <small>Dipakai untuk login. Huruf kecil, angka, titik.</small>
      </label>
      <label className="label">
        Password awal
        <input className="input" name="password" id="e-password" type="text" required minLength={8} autoComplete="new-password" />
        <small>Minimal 8 karakter.</small>
      </label>
      <label className="label">
        Peran
        <select className="select" name="role" id="e-role" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="kasir">Kasir (satu cabang)</option>
          <option value="owner">Owner (semua cabang)</option>
        </select>
      </label>
      {role === 'kasir' && (
        <label className="label">
          Cabang
          <select className="select" name="branch_id" id="e-branch" required defaultValue="">
            <option value="" disabled>Pilih cabang</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>
      )}
      <div className="flex items-end sm:col-span-2">
        <button className="btn btn-primary" disabled={pending}>{pending ? 'Membuat…' : 'Buat akun'}</button>
      </div>
      {state.error && <p role="alert" className="alert text-sm sm:col-span-2">{state.error}</p>}
      {state.ok && <p role="status" className="alert alert-ok text-sm sm:col-span-2">{state.ok}</p>}
    </form>
  )
}

export function EditEmployee({ p, branches, isSelf }: { p: Profile; branches: Branch[]; isSelf: boolean }) {
  const [open, setOpen] = useState(false)
  const [state, action, pending] = useActionState<EmpState, FormData>(updateEmployee, {})
  const [role, setRole] = useState(p.role)
  if (!open) return <button className="btn btn-sm" onClick={() => setOpen(true)}>Ubah</button>
  return (
    <form action={action} className="grid min-w-64 gap-2 text-left">
      <input type="hidden" name="id" value={p.id} />
      <select className="select" name="role" value={role} onChange={(e) => setRole(e.target.value as Profile['role'])} aria-label="Peran" disabled={isSelf}>
        <option value="kasir">Kasir</option>
        <option value="owner">Owner</option>
      </select>
      {isSelf && <input type="hidden" name="role" value="owner" />}
      {role === 'kasir' && (
        <select className="select" name="branch_id" defaultValue={p.branch_id ?? ''} aria-label="Cabang">
          {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      )}
      <input className="input" name="password" placeholder="Password baru (opsional)" autoComplete="new-password" aria-label="Password baru" />
      <label className="flex items-center gap-2 text-sm font-semibold">
        <input type="checkbox" name="active" defaultChecked={p.active} disabled={isSelf} className="h-5 w-5" /> Aktif
      </label>
      {isSelf && <input type="hidden" name="active" value="on" />}
      {state.error && <p className="text-sm text-brand">{state.error}</p>}
      {state.ok && <p className="text-sm text-ok">{state.ok}</p>}
      <div className="flex gap-2">
        <button className="btn btn-sm btn-primary" disabled={pending}>{pending ? '…' : 'Simpan'}</button>
        <button type="button" className="btn btn-sm" onClick={() => setOpen(false)}>Tutup</button>
      </div>
    </form>
  )
}
