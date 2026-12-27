'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { SECONDARY_BUTTON } from './styles'

export type RowAction = { label: string; danger?: boolean } & (
  | { href: string }
  | { onSelect: () => void }
)

// Reúne las acciones de una fila en un solo botón
export function RowMenu({
  name,
  actions,
  disabled,
}: {
  name: string
  actions: RowAction[]
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    // En las últimas filas, el menú quedaría cortado por el borde de la pantalla
    root.current?.querySelector('ul')?.scrollIntoView({ block: 'nearest' })
    const closeOutside = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const closeWithEscape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      trigger.current?.focus()
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('focusin', closeOutside)
    document.addEventListener('keydown', closeWithEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('focusin', closeOutside)
      document.removeEventListener('keydown', closeWithEscape)
    }
  }, [open])

  return (
    <div ref={root} className="relative ml-auto">
      <button
        ref={trigger}
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-label={`Opciones de ${name}`}
        onClick={() => setOpen(!open)}
        className={`${SECONDARY_BUTTON} inline-flex items-center gap-2`}
      >
        Opciones
        <svg aria-hidden viewBox="0 0 12 8" className={`w-3 ${open ? 'rotate-180' : ''}`}>
          <path d="M1 1.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" />
        </svg>
      </button>
      {open && (
        <ul className="absolute right-0 top-full z-20 mt-1 w-56 border border-stone-300 bg-white py-1 shadow-lg">
          {actions.map((action) => {
            const className = `flex min-h-11 w-full items-center px-4 text-left text-sm font-medium hover:bg-paper ${
              action.danger ? 'text-red-700' : 'text-ink'
            }`
            return (
              <li
                key={action.label}
                className={action.danger ? 'mt-1 border-t border-stone-200 pt-1' : ''}
              >
                {'href' in action ? (
                  <Link href={action.href} className={className}>
                    {action.label}
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false)
                      action.onSelect()
                    }}
                    className={className}
                  >
                    {action.label}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
