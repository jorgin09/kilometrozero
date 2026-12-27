'use client'

import { useState } from 'react'
import { orderMessage, whatsappLink } from '@/lib/cafe/purchases'
import type { CafeSupplier } from '@/lib/cafe/types'
import { FIELD, PRIMARY_BUTTON } from './styles'

export interface OrderOption {
  id: string
  name: string
  low: boolean
  sold: boolean // ya se le ha comprado
  suggestion: string // lo que se le compró la última vez
}

// Solo escribe el mensaje: el inventario cambia al registrar la compra
export function SupplierOrder({
  supplier,
  options,
}: {
  supplier: CafeSupplier
  options: OrderOption[]
}) {
  const [quantities, setQuantities] = useState<Record<string, string>>(() =>
    Object.fromEntries(options.filter((o) => o.sold).map((o) => [o.id, o.low ? o.suggestion : '']))
  )
  const rows = options.filter((o) => o.id in quantities)
  const others = options.filter((o) => !(o.id in quantities))
  const lines = rows
    .filter((o) => quantities[o.id].trim())
    .map((o) => ({ name: o.name, quantity: quantities[o.id] }))

  return (
    <section className="border border-stone-300 bg-white p-4">
      <h2 className="text-lg font-bold">Hacer un pedido</h2>
      <p className="text-sm text-stone-600">
        Escribe cuánto quieres de cada cosa. Lo vacío no se pide.
      </p>
      <ul className="mt-3 space-y-2">
        {rows.map((o) => (
          <li key={o.id}>
            <label className="flex flex-wrap items-center gap-x-4 text-sm font-medium">
              <span className="min-w-32 flex-1 break-words">
                {o.name}
                {o.low && <span className="block text-red-700">Por comprar</span>}
              </span>
              <input
                value={quantities[o.id]}
                maxLength={40}
                placeholder={o.suggestion || 'Cantidad'}
                onChange={(e) => setQuantities((all) => ({ ...all, [o.id]: e.target.value }))}
                className={`${FIELD} max-w-40`}
              />
            </label>
          </li>
        ))}
      </ul>
      {others.length > 0 && (
        <select
          aria-label="Agregar otro ingrediente"
          value=""
          onChange={(e) => {
            const id = e.target.value
            setQuantities((all) => ({ ...all, [id]: '' }))
          }}
          className={`${FIELD} mt-3`}
        >
          <option value="" disabled>
            Agregar otro ingrediente
          </option>
          {others.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      )}
      {lines.length > 0 && (
        <>
          <p className="mt-4 whitespace-pre-line break-words border-l-4 border-moss bg-paper p-3 text-sm">
            {orderMessage(supplier, lines)}
          </p>
          <a
            href={whatsappLink(supplier.phone, orderMessage(supplier, lines))}
            target="_blank"
            rel="noopener noreferrer"
            className={`${PRIMARY_BUTTON} mt-3 inline-flex items-center`}
          >
            Abrir en WhatsApp
          </a>
          <p className="mt-2 text-sm text-stone-600">
            Tú lo envías desde WhatsApp. Cuando recibas el producto, registra la compra.
          </p>
        </>
      )}
    </section>
  )
}
