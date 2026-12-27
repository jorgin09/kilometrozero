'use client'

import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { setOrderStatus } from '@/lib/cafe/actions'
import { formatTime } from '@/lib/cafe/format'
import type { CafeOrder, OrderStatus } from '@/lib/cafe/types'
import { CancelOrderButton } from './CancelOrderButton'
import { OrderItems } from './OrderItems'
import { TicketLink } from './TicketLink'
import { SectionTitle } from './SectionIcon'
import { PRIMARY_BUTTON } from './styles'

const REFRESH_MS = 15_000

const NEXT_STEP: Partial<Record<OrderStatus, { status: OrderStatus; label: string }>> = {
  pending: { status: 'preparing', label: 'Preparar' },
  preparing: { status: 'delivered', label: 'Entregar' },
}

function OrderCard({ order, isOwner }: { order: CafeOrder; isOwner: boolean }) {
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const next = NEXT_STEP[order.status]

  function advance() {
    if (!next) return
    startTransition(async () => {
      try {
        const result = await setOrderStatus(order.id, next.status)
        setError(result.ok ? null : result.error)
      } catch {
        setError('No hay conexión. Intenta de nuevo.')
      }
    })
  }

  return (
    <li className="border border-stone-300 bg-white p-3 lg:p-4">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <p className="min-w-0 break-words text-lg font-bold">
          #{order.number}
          {order.customer_name && <span className="font-medium"> · {order.customer_name}</span>}
        </p>
        <p className="shrink-0 text-sm text-stone-600">{formatTime(order.created_at)}</p>
      </div>
      <OrderItems items={order.items} />
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {next ? (
        <div className="mt-4">
          <button onClick={advance} disabled={pending} className={`${PRIMARY_BUTTON} w-full`}>
            {pending ? 'Guardando...' : next.label}
          </button>
          <div className="mt-2 flex justify-between">
            <TicketLink number={order.number} />
            {isOwner && <CancelOrderButton id={order.id} number={order.number} />}
          </div>
        </div>
      ) : (
        <TicketLink number={order.number} />
      )}
    </li>
  )
}

export function OrderBoard({
  open,
  delivered,
  isOwner,
}: {
  open: CafeOrder[]
  delivered: CafeOrder[]
  isOwner: boolean
}) {
  const router = useRouter()

  // Trae los pedidos que se registren desde otros dispositivos
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') router.refresh()
    }, REFRESH_MS)
    return () => clearInterval(timer)
  }, [router])

  const columns = [
    { title: 'Pendientes', orders: open.filter((o) => o.status === 'pending') },
    { title: 'En preparación', orders: open.filter((o) => o.status === 'preparing') },
    { title: 'Últimos entregados', orders: delivered, hideCount: true },
  ]

  return (
    <div>
      <SectionTitle section="orders">Pedidos</SectionTitle>
      <div className="mt-4 grid gap-4 md:grid-cols-3 lg:gap-6">
        {columns.map(({ title, orders, hideCount }) => (
          <section key={title}>
            <h2 className="mb-3 flex items-baseline justify-between border-b-2 border-ink pb-2 text-lg font-bold">
              {title}
              {!hideCount && <span>{orders.length}</span>}
            </h2>
            {orders.length === 0 ? (
              <p className="border border-dashed border-stone-300 p-4 text-sm text-stone-600">
                Sin pedidos
              </p>
            ) : (
              <ul className="space-y-3">
                {orders.map((order) => (
                  <OrderCard key={order.id} order={order} isOwner={isOwner} />
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </div>
  )
}
