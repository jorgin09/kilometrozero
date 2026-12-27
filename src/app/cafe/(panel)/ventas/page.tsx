import { CancelOrderButton } from '@/components/cafe/CancelOrderButton'
import { OrderItems } from '@/components/cafe/OrderItems'
import { TicketLink } from '@/components/cafe/TicketLink'
import { SectionTitle } from '@/components/cafe/SectionIcon'
import { FIELD, SECONDARY_BUTTON } from '@/components/cafe/styles'
import { getSales, requireOwner } from '@/lib/cafe/dal'
import {
  formatTime,
  isValidDate,
  money,
  PAYMENT_LABELS,
  paymentLabel,
  STATUS_LABELS,
  sumMoney,
  today,
} from '@/lib/cafe/format'
import type { PaymentMethod } from '@/lib/cafe/types'

export default async function CafeVentasPage({
  searchParams,
}: {
  searchParams: Promise<{ fecha?: string | string[] }>
}) {
  await requireOwner()
  const { fecha } = await searchParams
  const date = isValidDate(fecha) ? fecha : today()
  const orders = await getSales(date)
  const valid = orders.filter((o) => o.status !== 'cancelled')
  const cancelled = orders.length - valid.length
  const discounted = sumMoney(valid.map((o) => o.discount_amount))

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionTitle section="sales">Ventas del día</SectionTitle>
        <form className="flex items-end gap-2">
          <label className="text-sm font-medium">
            Fecha
            <input
              key={date}
              type="date"
              name="fecha"
              defaultValue={date}
              className={`${FIELD} mt-1`}
            />
          </label>
          <button className={SECONDARY_BUTTON}>Ver</button>
        </form>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="bg-ink p-4 text-paper">
          <dt className="text-sm text-paper/70">Total vendido</dt>
          <dd className="mt-1 text-2xl font-bold">{money(sumMoney(valid.map((o) => o.total)))}</dd>
          <dd className="text-sm text-paper/70">
            {valid.length} {valid.length === 1 ? 'pedido' : 'pedidos'}
            {cancelled > 0 && ` · ${cancelled} ${cancelled === 1 ? 'anulado' : 'anulados'}`}
          </dd>
          {discounted > 0 && (
            <dd className="text-sm text-paper/70">Descuentos: {money(discounted)}</dd>
          )}
        </div>
        {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((method) => {
          const paid = valid.filter((o) => o.payment_method === method && o.total > 0)
          return (
            <div key={method} className="border border-stone-300 bg-white p-4">
              <dt className="text-sm text-stone-600">{PAYMENT_LABELS[method]}</dt>
              <dd className="mt-1 text-2xl font-bold">
                {money(sumMoney(paid.map((o) => o.total)))}
              </dd>
              <dd className="text-sm text-stone-600">
                {paid.length} {paid.length === 1 ? 'pedido' : 'pedidos'}
              </dd>
            </div>
          )
        })}
      </dl>

      {orders.length === 0 ? (
        <p className="py-16 text-center text-stone-600">No hay ventas en esta fecha.</p>
      ) : (
        <ul className="mt-6 divide-y divide-stone-200 border border-stone-300 bg-white">
          {orders.map((order) => {
            const isCancelled = order.status === 'cancelled'
            return (
              <li key={order.id} className="flex flex-wrap items-start gap-x-6 gap-y-2 p-4">
                <div className="w-36 text-sm">
                  <p className="text-base font-bold">#{order.number}</p>
                  <p>{formatTime(order.created_at)}</p>
                  <p className="text-stone-600">{order.created_by_name}</p>
                </div>
                <div className="min-w-48 flex-1">
                  {order.customer_name && <p className="font-medium">{order.customer_name}</p>}
                  <OrderItems items={order.items} />
                  {order.discount_name && (
                    <p className="mt-1 break-words text-sm">
                      {order.discount_name}: −{money(order.discount_amount)}
                      {order.discount_note && ` (${order.discount_note})`}
                    </p>
                  )}
                </div>
                <div className="ml-auto text-right text-sm">
                  <p className={`text-base font-bold ${isCancelled ? 'line-through' : ''}`}>
                    {money(order.total)}
                  </p>
                  <p>{paymentLabel(order)}</p>
                  <p className={isCancelled ? 'text-red-700' : 'text-stone-600'}>
                    {STATUS_LABELS[order.status]}
                    {isCancelled && order.cancelled_by_name && ` por ${order.cancelled_by_name}`}
                  </p>
                  <div className="mt-1 flex justify-end gap-1">
                    <TicketLink number={order.number} />
                    {!isCancelled && <CancelOrderButton id={order.id} number={order.number} />}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
