'use client'

import { useState } from 'react'
import { money } from '@/lib/cafe/format'

export interface Bar {
  key: string
  label: string // corto, para el eje
  name: string // completo, para el detalle y la tabla
  orders: number
  total: number
}

const ordersText = (n: number) => `${n} ${n === 1 ? 'pedido' : 'pedidos'}`

// Espera al menos una barra con ventas
export function BarChart({ title, unit, bars }: { title: string; unit: string; bars: Bar[] }) {
  const [active, setActive] = useState<number | null>(null)
  const max = Math.max(...bars.map((b) => b.total))
  const shown = bars[active ?? bars.findIndex((b) => b.total === max)]
  const labelEvery = Math.ceil(bars.length / 8)

  return (
    <figure className="min-w-0 border border-stone-300 bg-white p-4">
      <figcaption>
        <span className="block text-lg font-bold">{title}</span>
        <span className="block text-sm text-stone-600">
          {active === null && 'Mejor: '}
          {shown.name} · <strong className="text-ink">{money(shown.total)}</strong> ·{' '}
          {ordersText(shown.orders)}
        </span>
      </figcaption>

      <div
        className="mt-4 flex h-44 border-b border-stone-400"
        onMouseLeave={() => setActive(null)}
      >
        {bars.map((bar, i) => (
          <button
            key={bar.key}
            type="button"
            aria-label={`${bar.name}: ${money(bar.total)}, ${ordersText(bar.orders)}`}
            onMouseEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
            onClick={() => setActive(i)}
            className="flex h-full min-w-0 flex-1 items-end justify-center px-px outline-none focus-visible:bg-stone-100"
          >
            <span
              className={`block w-full max-w-6 rounded-t ${
                active === null || active === i ? 'bg-moss-dark' : 'bg-moss-dark/50'
              }`}
              style={{ height: `${(bar.total / max) * 100}%`, minHeight: bar.total > 0 ? 2 : 0 }}
            />
          </button>
        ))}
      </div>
      <div aria-hidden className="mt-1 flex text-xs text-stone-600">
        {bars.map((bar, i) => (
          <span key={bar.key} className="flex min-w-0 flex-1 justify-center whitespace-nowrap">
            {i % labelEvery === 0 && bar.label}
          </span>
        ))}
      </div>

      <details className="mt-2 text-sm">
        <summary className="flex min-h-11 cursor-pointer items-center underline">Ver tabla</summary>
        <div className="max-h-72 overflow-y-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-stone-300">
                <th className="py-2 font-semibold">{unit}</th>
                <th className="py-2 text-right font-semibold">Pedidos</th>
                <th className="py-2 text-right font-semibold">Ventas</th>
              </tr>
            </thead>
            <tbody>
              {bars.map((bar) => (
                <tr key={bar.key} className="border-b border-stone-100">
                  <td className="py-2">{bar.name}</td>
                  <td className="py-2 text-right tabular-nums">{bar.orders}</td>
                  <td className="py-2 text-right tabular-nums">{money(bar.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  )
}
