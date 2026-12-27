import { TITLE } from './styles'

// Trazos sobre una cuadrícula de 24 × 24, todos con el mismo grosor
const ICONS = {
  sell: 'M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 3v3M12.5 3v3',
  orders: 'M9 4h6v3H9zM9 5H6v16h12V5h-3M9 12h6M9 16h4',
  register: 'M3 7h18v11H3zM12 10a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M6.5 12.5h.01M17.5 12.5h.01',
  sales: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  reports: 'M4 4v16h16M8 16v-4M12.5 16V8M17 16v-6',
  menu: 'M12 6v14M12 6c-2-1.5-5-2-9-2v14c4 0 7 .5 9 2 2-1.5 5-2 9-2V4c-4 0-7 .5-9 2',
  inventory: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9',
  staff:
    'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M2.5 20v-1a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v1M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.3a5 5 0 0 1 3.5 4.7v1',
  losses: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6',
  recipes: 'M6 3h12v18H6zM9.5 3v18M12.5 8h3M12.5 12h3',
  purchases:
    'M3 4h2.5l2 11h10l2-8H6.2M9 20.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2M16.5 20.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2',
  suppliers:
    'M9 17h6M5 17H3V6h11v11M14 10h4l3 3.5V17h-2M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4M17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4',
}

export type Section = keyof typeof ICONS

export function SectionIcon({ section, className = 'size-5' }: { section: Section; className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      <path d={ICONS[section]} />
    </svg>
  )
}

export function SectionTitle({
  section,
  children,
  className = '',
}: {
  section: Section
  children: React.ReactNode
  className?: string
}) {
  return (
    <h1 className={`${TITLE} flex items-center gap-3 ${className}`}>
      <span className="flex size-10 shrink-0 items-center justify-center bg-moss-dark text-paper">
        <SectionIcon section={section} className="size-6" />
      </span>
      {children}
    </h1>
  )
}
