import { Suspense } from 'react'
import Link from 'next/link'
import { getCurrentUser } from '@/lib/auth'
import { NavLinks } from '@/components/nav-links'
import { InstallButton } from '@/components/install-button'
import { OnlineBanner } from '@/components/online-banner'

export default function AppLayout({ children }: LayoutProps<'/'>) {
  return (
    <>
      <header className="sticky top-0 z-30 bg-brand text-white print:hidden">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 pt-3">
          <Link href="/kasir" className="display text-3xl font-extrabold">Kios Pomade</Link>
          <div className="flex items-center gap-2">
            <InstallButton />
            <Suspense fallback={<span className="h-9 w-28 rounded-full bg-white/15" />}>
              <UserChip />
            </Suspense>
          </div>
        </div>
        <Suspense fallback={<div className="h-12" />}>
          <Nav />
        </Suspense>
        <div className="pole" />
      </header>
      <OnlineBanner />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 pb-16">{children}</main>
    </>
  )
}

async function UserChip() {
  const user = await getCurrentUser()
  if (!user) return null
  return (
    <form action="/logout" method="post" className="flex items-center gap-2">
      <span className="hidden text-right text-sm leading-tight sm:block">
        <b className="block">{user.full_name}</b>
        <span className="opacity-85">{user.isOwner ? 'Owner · semua cabang' : `Kasir · ${user.branch?.name ?? '-'}`}</span>
      </span>
      <button className="rounded-full bg-white/15 px-3 py-2 text-sm font-semibold hover:bg-white/25">Keluar</button>
    </form>
  )
}

async function Nav() {
  const user = await getCurrentUser()
  const items = [
    { href: '/kasir', label: 'Kasir' },
    { href: '/penjualan', label: 'Penjualan' },
    { href: '/produk', label: 'Produk' },
    { href: '/stok', label: 'Stok' },
    { href: '/transfer', label: 'Transfer' },
    ...(user?.isOwner
      ? [
          { href: '/laporan', label: 'Laporan laba' },
          { href: '/karyawan', label: 'Karyawan' },
        ]
      : []),
  ]
  return <NavLinks items={items} />
}
