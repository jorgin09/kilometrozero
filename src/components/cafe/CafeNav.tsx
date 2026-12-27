'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { type Section, SectionIcon } from './SectionIcon'

type NavLink = { href: string; label: string; section: Section }

const SHARED: NavLink[] = [
  { href: '/cafe', label: 'Vender', section: 'sell' },
  { href: '/cafe/pedidos', label: 'Pedidos', section: 'orders' },
  { href: '/cafe/caja', label: 'Caja', section: 'register' },
]
// El dueño llega a las pérdidas desde las pestañas de Inventario
const BARISTA_LINKS: NavLink[] = [
  ...SHARED,
  { href: '/cafe/inventario/perdidas', label: 'Pérdidas', section: 'losses' },
]
const OWNER_LINKS: NavLink[] = [
  ...SHARED,
  { href: '/cafe/ventas', label: 'Ventas', section: 'sales' },
  { href: '/cafe/reportes', label: 'Reportes', section: 'reports' },
  { href: '/cafe/menu', label: 'Menú', section: 'menu' },
  { href: '/cafe/inventario', label: 'Inventario', section: 'inventory' },
  { href: '/cafe/personal', label: 'Personal', section: 'staff' },
]

export function CafeNav({ isOwner }: { isOwner: boolean }) {
  const pathname = usePathname()
  const nav = useRef<HTMLElement>(null)

  // En pantallas angostas la barra se desplaza y la sección actual podía quedar oculta
  useEffect(() => {
    nav.current
      ?.querySelector('[aria-current]')
      ?.scrollIntoView({ inline: 'center', block: 'nearest' })
  }, [pathname])

  return (
    <nav ref={nav} className="order-last -mx-3 flex w-[calc(100%+1.5rem)] overflow-x-auto font-semibold md:mx-0 lg:gap-1 md:order-none md:h-full md:w-auto">
      {(isOwner ? OWNER_LINKS : BARISTA_LINKS).map((link) => {
        const active =
          pathname === link.href || (link.href !== '/cafe' && pathname.startsWith(`${link.href}/`))
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? 'page' : undefined}
            className={`flex min-h-14 flex-col items-center justify-center gap-1 border-b-4 border-t-4 border-t-transparent px-3 text-[13px] leading-none md:px-2 lg:px-4 ${
              active ? 'border-b-paper' : 'border-b-transparent text-paper/70 hover:text-paper'
            }`}
          >
            <SectionIcon section={link.section} />
            {link.label}
          </Link>
        )
      })}
    </nav>
  )
}
