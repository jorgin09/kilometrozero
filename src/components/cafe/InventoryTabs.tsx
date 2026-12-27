import Link from 'next/link'
import { TITLE } from './styles'

const TABS = [
  { href: '/cafe/inventario', label: 'Existencias' },
  { href: '/cafe/inventario/perdidas', label: 'Pérdidas' },
  { href: '/cafe/inventario/recetas', label: 'Recetas' },
  { href: '/cafe/inventario/compras', label: 'Compras' },
  { href: '/cafe/inventario/proveedores', label: 'Proveedores' },
]

export function InventoryTabs({ current }: { current: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <h1 className={TITLE}>Inventario</h1>
      <nav aria-label="Inventario" className="flex flex-wrap gap-2">
        {TABS.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={tab.href === current ? 'page' : undefined}
            className={`flex min-h-11 items-center border px-4 text-sm font-medium ${
              tab.href === current
                ? 'border-moss-dark bg-moss-dark text-paper'
                : 'border-stone-300 bg-white hover:border-ink'
            }`}
          >
            {tab.label}
          </Link>
        ))}
      </nav>
    </div>
  )
}
