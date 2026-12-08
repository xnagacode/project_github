import { Suspense } from 'react'
import { requireOwner, getBranches } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { Loading, PageHead } from '@/components/ui'
import type { Profile } from '@/lib/types'
import { EditEmployee, NewEmployeeForm } from './employee-forms'

export const metadata = { title: 'Karyawan' }

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Employees />
    </Suspense>
  )
}

async function Employees() {
  const me = await requireOwner()
  const supabase = await createClient()
  const branches = await getBranches()
  const { data } = await supabase.from('profiles').select('id, full_name, username, role, branch_id, active').order('active', { ascending: false }).order('full_name')
  const people = (data ?? []) as Profile[]
  const bname = new Map(branches.map((b) => [b.id, b.name]))
  const configured = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY)

  return (
    <>
      <PageHead title="Karyawan" sub="Kasir hanya bisa berjualan dan melihat transaksi di cabangnya. Owner melihat semua cabang, harga modal, dan laporan laba." />
      {!configured && <p className="alert mb-4">SUPABASE_SERVICE_ROLE_KEY belum diisi di server, jadi akun baru belum bisa dibuat.</p>}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead><tr><th>Nama</th><th>Username</th><th>Peran</th><th>Cabang</th><th>Status</th><th /></tr></thead>
            <tbody>
              {people.map((p) => (
                <tr key={p.id} className={p.active ? '' : 'opacity-55'}>
                  <td><b>{p.full_name}</b>{p.id === me.id && <span className="pill ml-2">Anda</span>}</td>
                  <td>{p.username}</td>
                  <td><span className={`pill ${p.role === 'owner' ? 'pill-warn' : ''}`}>{p.role === 'owner' ? 'Owner' : 'Kasir'}</span></td>
                  <td>{p.branch_id ? bname.get(p.branch_id) : 'Semua'}</td>
                  <td>{p.active ? <span className="pill pill-ok">Aktif</span> : <span className="pill pill-bad">Nonaktif</span>}</td>
                  <td className="n"><EditEmployee p={p} branches={branches} isSelf={p.id === me.id} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <NewEmployeeForm branches={branches} />
      </div>
    </>
  )
}
