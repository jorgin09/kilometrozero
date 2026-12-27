import { NextResponse, type NextRequest } from 'next/server'
import { getAccounting, getStaff } from '@/lib/cafe/dal'
import {
  daysBetween,
  isValidDate,
  LOSS_REASONS,
  MAX_REPORT_DAYS,
  MOVEMENT_LABELS,
  paymentLabel,
  STATUS_LABELS,
  sumMoney,
} from '@/lib/cafe/format'
import { createXlsx } from '@/lib/cafe/xlsx'

export async function GET(request: NextRequest) {
  if ((await getStaff())?.role !== 'owner') {
    return new NextResponse('Solo el dueño puede descargar los reportes.', { status: 403 })
  }
  const from = request.nextUrl.searchParams.get('desde')
  const to = request.nextUrl.searchParams.get('hasta')
  if (
    !isValidDate(from) ||
    !isValidDate(to) ||
    to < from ||
    daysBetween(from, to) >= MAX_REPORT_DAYS
  ) {
    return new NextResponse('Las fechas no son válidas.', { status: 400 })
  }

  const { orders, losses, shifts, movements } = await getAccounting(from, to)

  const file = createXlsx([
    {
      name: 'Ventas',
      columns: [
        { title: 'Pedido', width: 9 },
        { title: 'Fecha', width: 17 },
        { title: 'Cliente', width: 20 },
        { title: 'Atendió', width: 16 },
        { title: 'Pago', width: 14 },
        { title: 'Estado', width: 15 },
        { title: 'Subtotal', width: 12, money: true },
        { title: 'Descuento', width: 12, money: true },
        { title: 'Tipo de descuento', width: 20 },
        { title: 'Motivo', width: 24 },
        { title: 'Cobrado', width: 12, money: true },
      ],
      // Lo anulado va en cero para que sumar la columna dé lo realmente cobrado
      rows: orders.map((o) => [
        o.number,
        new Date(o.created_at),
        o.customer_name,
        o.created_by_name,
        paymentLabel(o),
        STATUS_LABELS[o.status],
        sumMoney([o.total, o.discount_amount]),
        o.discount_amount,
        o.discount_name,
        o.discount_note,
        o.status === 'cancelled' ? 0 : o.total,
      ]),
    },
    {
      name: 'Productos',
      columns: [
        { title: 'Pedido', width: 9 },
        { title: 'Fecha', width: 17 },
        { title: 'Estado', width: 15 },
        { title: 'Producto', width: 24 },
        { title: 'Tamaño', width: 12 },
        { title: 'Extras', width: 28 },
        { title: 'Cantidad', width: 10 },
        { title: 'Precio unitario', width: 15, money: true },
        { title: 'Importe antes de descuento', width: 26, money: true },
      ],
      rows: orders.flatMap((o) =>
        o.items.map((i) => [
          o.number,
          new Date(o.created_at),
          STATUS_LABELS[o.status],
          i.product_name,
          i.size_name,
          i.extras.map((e) => e.name).join(', '),
          i.quantity,
          i.unit_price,
          sumMoney([i.unit_price * i.quantity]),
        ])
      ),
    },
    {
      name: 'Cierres de caja',
      columns: [
        { title: 'Apertura', width: 17 },
        { title: 'Abrió', width: 16 },
        { title: 'Cierre', width: 17 },
        { title: 'Cerró', width: 16 },
        { title: 'Efectivo inicial', width: 16, money: true },
        { title: 'Efectivo esperado', width: 17, money: true },
        { title: 'Efectivo contado', width: 17, money: true },
        { title: 'Diferencia', width: 12, money: true },
        { title: 'Nota', width: 30 },
      ],
      rows: shifts.map((s) => [
        new Date(s.opened_at),
        s.opened_by_name,
        new Date(s.closed_at!),
        s.closed_by_name,
        s.opening_cash,
        s.expected_cash,
        s.counted_cash,
        sumMoney([s.counted_cash!, -s.expected_cash!]),
        s.note,
      ]),
    },
    {
      name: 'Movimientos de caja',
      columns: [
        { title: 'Fecha', width: 17 },
        { title: 'Tipo', width: 12 },
        { title: 'Motivo', width: 34 },
        { title: 'Registró', width: 16 },
        { title: 'Monto', width: 12, money: true },
      ],
      rows: movements.map((m) => [
        new Date(m.created_at),
        MOVEMENT_LABELS[m.kind],
        m.description,
        m.created_by_name,
        m.amount,
      ]),
    },
    {
      name: 'Pérdidas',
      columns: [
        { title: 'Fecha', width: 17 },
        { title: 'Qué se perdió', width: 26 },
        { title: 'Cantidad', width: 10 },
        { title: 'Unidad', width: 10 },
        { title: 'Motivo', width: 24 },
        { title: 'Nota', width: 30 },
        { title: 'Registró', width: 16 },
        { title: 'Estado', width: 12 },
        { title: 'Costo', width: 12, money: true },
      ],
      // Lo anulado va en cero, igual que en Ventas
      rows: losses.map((l) => [
        new Date(l.created_at),
        l.item_name,
        l.quantity,
        l.unit,
        LOSS_REASONS[l.reason],
        l.note,
        l.created_by_name,
        l.cancelled_at ? 'Anulada' : 'Registrada',
        l.cancelled_at ? 0 : (l.cost ?? null),
      ]),
    },
  ])

  return new NextResponse(new Uint8Array(file), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="cafe-km0-${from}-a-${to}.xlsx"`,
      'Cache-Control': 'no-store',
    },
  })
}
