import Link from 'next/link'
import { SectionIcon, type IconName } from './SectionIcon'

export type RowAction = { label: string; icon: IconName; danger?: boolean } & (
  { href: string } | { onSelect: () => void }
)

export const actionClass = (danger = false) =>
  `inline-flex min-h-[52px] min-w-[62px] flex-col items-center justify-center gap-1 border px-1.5 py-1 text-center text-xs font-medium leading-none disabled:cursor-not-allowed disabled:opacity-40 ${
    danger
      ? 'border-red-200 bg-white text-red-700 enabled:hover:border-red-700 enabled:hover:bg-red-50'
      : 'border-stone-300 bg-white text-ink hover:border-moss-dark enabled:hover:bg-moss-dark enabled:hover:text-paper'
  }`

export function ActionButton({
  icon,
  danger,
  children,
  ...props
}: { icon: IconName; danger?: boolean } & Omit<React.ComponentProps<'button'>, 'className'>) {
  return (
    <button type="button" {...props} className={actionClass(danger)}>
      <SectionIcon section={icon} />
      {children}
    </button>
  )
}

// Las acciones de una fila, siempre a la vista: icono arriba y nombre corto abajo
export function RowActions({
  name,
  actions,
  disabled,
}: {
  name: string
  actions: RowAction[]
  disabled?: boolean
}) {
  return (
    <div
      role="group"
      aria-label={`Opciones de ${name}`}
      className="ml-auto flex w-full gap-1 *:min-w-0 *:flex-1 *:px-0.5 *:text-[11px] sm:w-auto sm:*:min-w-[62px] sm:*:px-1.5 sm:*:text-xs"
    >
      {actions.map((action) =>
        'href' in action ? (
          <Link
            key={action.label}
            href={action.href}
            // Hay dos enlaces por fila: precargarlos todos haría decenas de consultas
            prefetch={false}
            className={`${actionClass(action.danger)} hover:bg-moss-dark hover:text-paper`}
          >
            <SectionIcon section={action.icon} />
            {action.label}
          </Link>
        ) : (
          <ActionButton
            key={action.label}
            icon={action.icon}
            danger={action.danger}
            disabled={disabled}
            onClick={action.onSelect}
          >
            {action.label}
          </ActionButton>
        )
      )}
    </div>
  )
}
