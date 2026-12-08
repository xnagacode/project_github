'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

export function NavLinks({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname()
  return (
    <nav className="mx-auto mt-2 flex max-w-7xl gap-1 overflow-x-auto px-4 [scrollbar-width:none]">
      {items.map((it) => {
        const active = path === it.href || path.startsWith(it.href + '/')
        return (
          <Link
            key={it.href}
            href={it.href}
            aria-current={active ? 'page' : undefined}
            className={`flex min-h-11 flex-none items-center rounded-t-lg px-4 font-semibold ${
              active ? 'bg-white text-ink' : 'text-white/90 hover:text-white'
            }`}
          >
            {it.label}
          </Link>
        )
      })}
    </nav>
  )
}
