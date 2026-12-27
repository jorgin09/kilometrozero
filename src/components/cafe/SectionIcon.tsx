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
  losses: 'M3 6l6 6 4-4 8 8M21 10v6h-6',
  recipes: 'M6 3h12v18H6zM9.5 3v18M12.5 8h3M12.5 12h3',
  purchases:
    'M3 4h2.5l2 11h10l2-8H6.2M9 20.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2M16.5 20.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2',
  suppliers:
    'M9 17h6M5 17H3V6h11v11M14 10h4l3 3.5V17h-2M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4M17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4',
  // Acciones
  count: 'M9 4h6v3H9zM9 5H6v16h12V5h-3M9 14l2 2 4-4',
  edit: 'M4 20l1-4L16.5 4.5l3 3L8 19zM14 7l3 3',
  delete: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6',
  cancel: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M5.7 5.7l12.6 12.6',
  remove: 'M6 6l12 12M18 6L6 18',
  save: 'M4 12.5l5 5L20 6.5',
  password: 'M8 11a4 4 0 1 0 0 8 4 4 0 0 0 0-8M11 12l8-8M16 7l3 3',
  role: 'M4 8h15l-4-4M20 16H5l4 4',
  block: 'M6 11h12v10H6zM8.5 11V7a3.5 3.5 0 0 1 7 0v4',
  unblock: 'M6 11h12v10H6zM8.5 11V7a3.5 3.5 0 0 1 6.8-1',
  bank: 'M3 9l9-5 9 5zM5 9v9M10 9v9M14 9v9M19 9v9M3 20h18',
}

export type IconName = keyof typeof ICONS
export type Section = IconName

export function SectionIcon({
  section,
  className = 'size-5',
}: {
  section: Section
  className?: string
}) {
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
