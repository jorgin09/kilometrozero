'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'

const SHARED = [
  { href: '/cafe', label: 'Vender' },
  { href: '/cafe/pedidos', label: 'Pedidos' },
  { href: '/cafe/caja', label: 'Caja' },
]
// El dueño llega a las pérdidas desde las pestañas de Inventario
const BARISTA_LINKS = [...SHARED, { href: '/cafe/inventario/perdidas', label: 'Pérdidas' }]
const OWNER_LINKS = [
  ...SHARED,
  { href: '/cafe/ventas', label: 'Ventas' },
  { href: '/cafe/reportes', label: 'Reportes' },
  { href: '/cafe/menu', label: 'Menú' },
  { href: '/cafe/inventario', label: 'Inventario' },
  { href: '/cafe/personal', label: 'Personal' },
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
            className={`flex min-h-12 items-center border-b-4 border-t-4 border-t-transparent px-3 md:px-2 lg:px-4 ${
              active ? 'border-b-paper' : 'border-b-transparent text-paper/70 hover:text-paper'
            }`}
          >
            {link.label}
          </Link>
        )
      })}
    </nav>
  )
}
