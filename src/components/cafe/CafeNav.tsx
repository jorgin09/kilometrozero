'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const LINKS = [
  { href: '/cafe', label: 'Vender', ownerOnly: false },
  { href: '/cafe/pedidos', label: 'Pedidos', ownerOnly: false },
  { href: '/cafe/caja', label: 'Caja', ownerOnly: false },
  { href: '/cafe/ventas', label: 'Ventas', ownerOnly: true },
  { href: '/cafe/reportes', label: 'Reportes', ownerOnly: true },
  { href: '/cafe/menu', label: 'Menú', ownerOnly: true },
  { href: '/cafe/inventario', label: 'Inventario', ownerOnly: true },
  { href: '/cafe/personal', label: 'Personal', ownerOnly: true },
]

export function CafeNav({ isOwner }: { isOwner: boolean }) {
  const pathname = usePathname()

  return (
    <nav className="order-last -mx-3 flex w-[calc(100%+1.5rem)] overflow-x-auto font-semibold md:mx-0 lg:gap-1 md:order-none md:h-full md:w-auto">
      {LINKS.filter((link) => isOwner || !link.ownerOnly).map((link) => {
        const active =
          pathname === link.href || (link.href !== '/cafe' && pathname.startsWith(`${link.href}/`))
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? 'page' : undefined}
            className={`flex min-h-12 items-center border-b-4 border-t-4 border-t-transparent px-3 lg:px-4 ${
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
