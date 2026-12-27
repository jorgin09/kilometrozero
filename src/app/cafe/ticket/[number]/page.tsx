import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { PrintButton } from '@/components/cafe/PrintButton'
import { getTicket } from '@/lib/cafe/dal'
import { formatTicketDate, money, paymentLabel, sumMoney } from '@/lib/cafe/format'

export const metadata: Metadata = {
  title: 'Ticket · Café KM0',
  robots: { index: false },
}

export default async function CafeTicketPage({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params
  const order = /^\d{1,15}$/.test(number) ? await getTicket(Number(number)) : null
  if (!order) notFound()

  // Las impresoras de 58 y 80 mm solo imprimen unos 48 y 72 mm: de ahí los márgenes
  // laterales y el ancho máximo, que también sirve para hoja normal
  return (
    <main className="mx-auto w-full max-w-[70mm] py-6 text-black print:mx-0 print:py-0">
      <style>{'@page { margin: 3mm 5mm } @media print { body { background: #fff; min-height: 0 } }'}</style>

      <div className="mb-4 text-center print:hidden">
        <PrintButton />
      </div>

      <article className="bg-white p-4 text-[12px] leading-snug print:p-0">
        <header className="text-center">
          <p className="text-[18px] font-extrabold">CAFÉ KM0</p>
          <p>Kilómetro Zero</p>
          <p className="mt-2 text-[22px] font-extrabold">#{order.number}</p>
          {order.customer_name && <p className="text-[15px] font-bold">{order.customer_name}</p>}
          <p>{formatTicketDate(order.created_at)}</p>
          <p>Atendió: {order.created_by_name}</p>
          {order.status === 'cancelled' && (
            <p className="mt-2 border-2 border-black py-1 text-[16px] font-extrabold">ANULADO</p>
          )}
        </header>

        <ul className="my-3 space-y-2 border-y border-dashed border-black py-3">
          {order.items.map((item) => (
            <li key={item.id} className="flex break-inside-avoid justify-between gap-2">
              <div className="min-w-0">
                <p className="break-words font-semibold">
                  {item.quantity} × {item.product_name} {item.size_name}
                </p>
                {item.extras.map((extra) => (
                  <p key={extra.id} className="pl-3">
                    + {extra.name}
                  </p>
                ))}
                {item.quantity > 1 && <p className="pl-3">{money(item.unit_price)} c/u</p>}
              </div>
              <p className="shrink-0">{money(sumMoney([item.unit_price * item.quantity]))}</p>
            </li>
          ))}
        </ul>

        {order.discount_name && (
          <>
            <p className="flex justify-between">
              <span>Subtotal</span>
              <span>{money(sumMoney([order.total, order.discount_amount]))}</span>
            </p>
            <p className="flex justify-between gap-2">
              <span className="min-w-0 break-words">{order.discount_name}</span>
              <span className="shrink-0">−{money(order.discount_amount)}</span>
            </p>
          </>
        )}
        <p className="flex justify-between text-[16px] font-extrabold">
          <span>TOTAL</span>
          <span>{money(order.total)}</span>
        </p>
        <p className="flex justify-between">
          <span>Pago</span>
          <span>{paymentLabel(order)}</span>
        </p>

        <footer className="mt-4 text-center">
          <p className="font-semibold">¡Gracias por tu visita!</p>
          <p className="mt-1 text-[11px]">Comprobante interno. No es factura.</p>
        </footer>
      </article>
    </main>
  )
}
