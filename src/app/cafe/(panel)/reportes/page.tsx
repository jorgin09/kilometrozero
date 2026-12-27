import Link from 'next/link'
import { BarChart } from '@/components/cafe/BarChart'
import { SectionTitle } from '@/components/cafe/SectionIcon'
import { FIELD, SECONDARY_BUTTON } from '@/components/cafe/styles'
import { getLosses, getReport, requireOwner } from '@/lib/cafe/dal'
import {
  addDays,
  daysBetween,
  formatDay,
  isValidDate,
  LOSS_REASONS,
  MAX_REPORT_DAYS,
  money,
  sumMoney,
  today,
} from '@/lib/cafe/format'
import type { LossReason } from '@/lib/cafe/types'

type Param = string | string[] | undefined

export default async function CafeReportesPage({
  searchParams,
}: {
  searchParams: Promise<{ desde?: Param; hasta?: Param }>
}) {
  await requireOwner()
  const { desde, hasta } = await searchParams
  const now = today()
  const monthStart = `${now.slice(0, 7)}-01`
  const lastMonthEnd = addDays(monthStart, -1)

  const ranges = [
    { label: 'Hoy', from: now, to: now },
    { label: '7 días', from: addDays(now, -6), to: now },
    { label: 'Este mes', from: monthStart, to: now },
    { label: 'Mes pasado', from: `${lastMonthEnd.slice(0, 7)}-01`, to: lastMonthEnd },
  ]

  let { from, to } = ranges[1]
  let problem: string | null = null
  if (desde !== undefined || hasta !== undefined) {
    if (!isValidDate(desde) || !isValidDate(hasta) || hasta < desde) {
      problem = 'Las fechas no son válidas. Se muestran los últimos 7 días.'
    } else if (daysBetween(desde, hasta) >= MAX_REPORT_DAYS) {
      problem = `El periodo máximo es de ${MAX_REPORT_DAYS} días. Se muestran los últimos 7 días.`
    } else {
      from = desde
      to = hasta
    }
  }

  const [report, allLosses] = await Promise.all([getReport(from, to), getLosses(from, to)])
  const losses = allLosses.filter((l) => !l.cancelled_at)
  const lossCost = (rows: typeof losses) => sumMoney(rows.map((l) => l.cost ?? 0))
  const lossesByReason = (Object.keys(LOSS_REASONS) as LossReason[])
    .map((reason) => ({ reason, rows: losses.filter((l) => l.reason === reason) }))
    .filter((r) => r.rows.length > 0)
    .sort((a, b) => lossCost(b.rows) - lossCost(a.rows))
  const unknownCost = losses.filter((l) => l.cost === null).length
  const activeHours = report.by_hour.filter((h) => h.orders > 0).map((h) => h.hour)
  const hours = report.by_hour.filter(
    (h) => h.hour >= Math.min(...activeHours) && h.hour <= Math.max(...activeHours)
  )
  const topQuantity = Math.max(...report.products.map((p) => p.quantity))

  return (
    <div>
      <SectionTitle section="reports">Reportes</SectionTitle>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <nav aria-label="Periodo" className="flex flex-wrap gap-2">
          {ranges.map((range) => {
            const active = range.from === from && range.to === to
            return (
              <Link
                key={range.label}
                href={`/cafe/reportes?desde=${range.from}&hasta=${range.to}`}
                aria-current={active ? 'true' : undefined}
                className={`flex min-h-11 items-center border px-4 text-sm font-medium ${
                  active
                    ? 'border-moss-dark bg-moss-dark text-paper'
                    : 'border-stone-300 bg-white hover:border-ink'
                }`}
              >
                {range.label}
              </Link>
            )
          })}
        </nav>
        <form key={`${from}${to}`} className="flex flex-wrap items-end gap-2">
          <label className="text-sm font-medium">
            Desde
            <input type="date" name="desde" required defaultValue={from} className={`${FIELD} mt-1`} />
          </label>
          <label className="text-sm font-medium">
            Hasta
            <input type="date" name="hasta" required defaultValue={to} className={`${FIELD} mt-1`} />
          </label>
          <button className={SECONDARY_BUTTON}>Ver</button>
          <a
            href={`/cafe/reportes/excel?desde=${from}&hasta=${to}`}
            download
            className={`${SECONDARY_BUTTON} inline-flex items-center`}
          >
            Descargar Excel
          </a>
        </form>
      </div>
      {problem && (
        <p role="alert" className="mt-3 text-sm text-red-700">
          {problem}
        </p>
      )}

      <dl className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <div className="bg-ink p-4 text-paper">
          <dt className="text-sm text-paper/70">Ventas</dt>
          <dd className="mt-1 text-2xl font-bold">{money(report.total)}</dd>
        </div>
        {[
          { label: 'Pedidos', value: String(report.orders) },
          {
            label: 'Promedio por pedido',
            value: money(report.orders ? report.total / report.orders : 0),
          },
          { label: 'Descuentos', value: money(sumMoney(report.discounts.map((d) => d.total))) },
          { label: 'Gastos de caja', value: money(report.expenses) },
          { label: 'Pérdidas', value: money(lossCost(losses)) },
        ].map((stat) => (
          <div key={stat.label} className="border border-stone-300 bg-white p-4">
            <dt className="text-sm text-stone-600">{stat.label}</dt>
            <dd className="mt-1 text-2xl font-bold">{stat.value}</dd>
          </div>
        ))}
      </dl>

      {report.orders === 0 ? (
        <p className="py-16 text-center text-stone-600">No hay ventas en este periodo.</p>
      ) : (
        <div className="mt-4 grid items-start gap-4 md:grid-cols-2">
          {report.total > 0 && report.by_day.length > 1 && (
            <BarChart
              title="Ventas por día"
              unit="Día"
              bars={report.by_day.map((d) => ({
                key: d.day,
                label: `${Number(d.day.slice(8))}/${Number(d.day.slice(5, 7))}`,
                name: formatDay(d.day),
                orders: d.orders,
                total: d.total,
              }))}
            />
          )}
          {report.total > 0 && (
            <BarChart
              title="Ventas por hora"
              unit="Hora"
              bars={hours.map((h) => ({
                key: String(h.hour),
                label: `${h.hour}h`,
                name: `${h.hour}:00 a ${h.hour}:59`,
                orders: h.orders,
                total: h.total,
              }))}
            />
          )}

          <section className="border border-stone-300 bg-white p-4 md:col-span-2">
            <h2 className="text-lg font-bold">Productos vendidos</h2>
            {report.discounts.length > 0 && (
              <p className="text-sm text-stone-600">Importes antes de descuentos.</p>
            )}
            <table className="mt-2 w-full text-left text-sm">
              <thead>
                <tr className="border-b border-stone-300">
                  <th className="py-2 font-semibold">Producto</th>
                  <th className="w-1/3 py-2">
                    <span className="sr-only">Proporción</span>
                  </th>
                  <th className="py-2 text-right font-semibold">Unidades</th>
                  <th className="py-2 text-right font-semibold">Ventas</th>
                </tr>
              </thead>
              <tbody>
                {report.products.map((p) => (
                  <tr key={p.name} className="border-b border-stone-100">
                    <td className="py-3 pr-4 font-medium">{p.name}</td>
                    <td aria-hidden>
                      <span
                        className="block h-3 rounded-r bg-moss-dark"
                        style={{ width: `${(p.quantity / topQuantity) * 100}%` }}
                      />
                    </td>
                    <td className="py-3 text-right tabular-nums">{p.quantity}</td>
                    <td className="py-3 text-right tabular-nums">{money(p.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {report.discounts.length > 0 && (
            <section className="border border-stone-300 bg-white p-4 md:col-span-2">
              <h2 className="text-lg font-bold">Descuentos y cortesías</h2>
              <table className="mt-2 w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-stone-300">
                    <th className="py-2 font-semibold">Descuento</th>
                    <th className="py-2 text-right font-semibold">Pedidos</th>
                    <th className="py-2 text-right font-semibold">Descontado</th>
                  </tr>
                </thead>
                <tbody>
                  {report.discounts.map((d) => (
                    <tr key={d.name} className="border-b border-stone-100">
                      <td className="break-words py-3 pr-4 font-medium">{d.name}</td>
                      <td className="py-3 text-right tabular-nums">{d.orders}</td>
                      <td className="py-3 text-right tabular-nums">{money(d.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </div>
      )}

      {losses.length > 0 && (
        <section className="mt-4 border border-stone-300 bg-white p-4">
          <h2 className="text-lg font-bold">Pérdidas</h2>
          <p className="text-sm text-stone-600">
            Al costo de los ingredientes, no al precio de venta.
            {unknownCost > 0 &&
              ` ${unknownCost} sin costo conocido: falta la receta o una compra.`}
          </p>
          <table className="mt-2 w-full text-left text-sm">
            <thead>
              <tr className="border-b border-stone-300">
                <th className="py-2 font-semibold">Motivo</th>
                <th className="py-2 text-right font-semibold">Registros</th>
                <th className="py-2 text-right font-semibold">Costo</th>
              </tr>
            </thead>
            <tbody>
              {lossesByReason.map(({ reason, rows }) => (
                <tr key={reason} className="border-b border-stone-100">
                  <td className="py-3 pr-4 font-medium">{LOSS_REASONS[reason]}</td>
                  <td className="py-3 text-right tabular-nums">{rows.length}</td>
                  <td className="py-3 text-right tabular-nums">{money(lossCost(rows))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  )
}
