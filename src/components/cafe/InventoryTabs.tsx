import Link from 'next/link'
import { type Section, SectionIcon, SectionTitle } from './SectionIcon'

const TABS: { href: string; label: string; section: Section }[] = [
  { href: '/cafe/inventario', label: 'Existencias', section: 'inventory' },
  { href: '/cafe/inventario/perdidas', label: 'Pérdidas', section: 'losses' },
  { href: '/cafe/inventario/recetas', label: 'Recetas', section: 'recipes' },
  { href: '/cafe/inventario/compras', label: 'Compras', section: 'purchases' },
  { href: '/cafe/inventario/proveedores', label: 'Proveedores', section: 'suppliers' },
]

export function InventoryTabs({ current }: { current: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <SectionTitle section="inventory">Inventario</SectionTitle>
      <nav aria-label="Inventario" className="flex flex-wrap gap-2">
        {TABS.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={tab.href === current ? 'page' : undefined}
            className={`flex min-h-11 items-center gap-2 border px-3 text-sm font-medium ${
              tab.href === current
                ? 'border-moss-dark bg-moss-dark text-paper'
                : 'border-stone-300 bg-white hover:border-ink'
            }`}
          >
            <SectionIcon section={tab.section} />
            {tab.label}
          </Link>
        ))}
      </nav>
    </div>
  )
}
