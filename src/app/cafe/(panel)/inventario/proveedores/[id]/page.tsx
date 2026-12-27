import Link from 'next/link'
import { notFound } from 'next/navigation'
import { InventoryTabs } from '@/components/cafe/InventoryTabs'
import { PurchaseRow } from '@/components/cafe/Purchases'
import { SupplierOrder } from '@/components/cafe/SupplierOrder'
import { SupplierDetails } from '@/components/cafe/Suppliers'
import { PRIMARY_BUTTON } from '@/components/cafe/styles'
import { formatDay, money, sumMoney, today } from '@/lib/cafe/format'
import {
  getIngredients,
  getPurchaseHistory,
  getPurchases,
  getSuppliers,
} from '@/lib/cafe/inventory'
import {
  comparePrices,
  formatPrice,
  getPrices,
  orderQuantity,
  type PriceEntry,
} from '@/lib/cafe/purchases'

function Change({ now, before }: { now: PriceEntry; before?: PriceEntry }) {
  if (!before) return 'Primera compra'
  const difference = sumMoney([now.price, -before.price])
  if (difference === 0) return 'Sin cambio'
  const percent = Math.round(Math.abs(difference / before.price) * 100)
  return (
    <span className={difference > 0 ? 'text-red-700' : 'text-moss-dark'}>
      {difference > 0 ? 'Subió' : 'Bajó'} {money(Math.abs(difference))}
      {percent > 0 && ` (${percent} %)`}
    </span>
  )
}

function Cheapest({ entry, options }: { entry: PriceEntry; options: PriceEntry[] }) {
  if (options.length === 1) return 'Solo se lo has comprado aquí'
  if (options[0].price >= entry.price) return 'Es el mejor precio'
  return `${formatPrice(options[0].price, entry.unit)} en ${options[0].supplier_name}`
}

export default async function CafeSupplierPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [suppliers, ingredients, { pending }, history] = await Promise.all([
    getSuppliers(),
    getIngredients(),
    getPurchases(),
    getPurchaseHistory(),
  ])
  const supplier = suppliers.find((s) => s.id === id)
  if (!supplier) notFound()

  const now = today()
  const debts = pending.filter((p) => p.supplier_id === id)
  const purchases = history.filter((p) => p.supplier_id === id)
  const valid = purchases.filter((p) => !p.cancelled_at)
  const settled = purchases.filter((p) => p.payment !== 'pending' || p.cancelled_at)
  const prices = getPrices(history)
  const own = prices.filter((p) => p.supplier_id === id)
  const sold = ingredients
    .map((i) => ({ ingredient: i, entries: own.filter((p) => p.ingredient_id === i.id) }))
    .filter((s) => s.entries.length > 0)

  return (
    <>
      <InventoryTabs current="/cafe/inventario/proveedores" />
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <Link
            href="/cafe/inventario/proveedores"
            className="inline-flex min-h-11 items-center text-sm underline"
          >
            Todos los proveedores
          </Link>
          <h2 className="break-words text-xl font-bold">{supplier.name}</h2>
        </div>
        {ingredients.length > 0 && (
          <Link
            href={`/cafe/inventario/compras?proveedor=${id}`}
            className={`${PRIMARY_BUTTON} inline-flex items-center`}
          >
            Registrar compra
          </Link>
        )}
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
        {[
          { label: 'Por pagar', value: money(sumMoney(debts.map((p) => p.total))), alert: debts.length > 0 },
          { label: 'Comprado en 12 meses', value: money(sumMoney(valid.map((p) => p.total))) },
          { label: 'Última compra', value: valid[0] ? formatDay(valid[0].purchased_on) : 'Ninguna' },
        ].map((stat) => (
          <div key={stat.label} className="border border-stone-300 bg-white p-4">
            <dt className="text-sm text-stone-600">{stat.label}</dt>
            <dd className={`mt-1 text-xl font-bold ${stat.alert ? 'text-red-700' : ''}`}>
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <SupplierDetails supplier={supplier} />
          {debts.length > 0 && (
            <section className="border border-stone-300 bg-white">
              <h2 className="p-4 pb-0 text-lg font-bold">Por pagar</h2>
              <ul className="divide-y divide-stone-200">
                {debts.map((p) => (
                  <PurchaseRow key={p.id} purchase={p} today={now} />
                ))}
              </ul>
            </section>
          )}
          {sold.length > 0 && (
            <section className="border border-stone-300 bg-white p-4">
              <h2 className="text-lg font-bold">Precios</h2>
              <ul className="divide-y divide-stone-200">
                {sold.map(({ ingredient, entries }) => (
                  <li key={ingredient.id} className="py-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-6">
                      <p className="break-words font-semibold">{ingredient.name}</p>
                      <p className="font-bold tabular-nums">
                        {formatPrice(entries[0].price, entries[0].unit)}
                      </p>
                    </div>
                    <div className="flex flex-wrap justify-between gap-x-6 text-sm text-stone-600">
                      <p className="break-words">
                        <Cheapest entry={entries[0]} options={comparePrices(prices, ingredient.id)} />
                      </p>
                      <p>
                        <Change now={entries[0]} before={entries[1]} />
                      </p>
                    </div>
                    {entries.length > 1 && (
                      <details className="text-sm">
                        <summary className="inline-flex min-h-11 cursor-pointer items-center underline">
                          Ver precios anteriores
                        </summary>
                        <ul>
                          {entries.map((e) => (
                            <li key={e.key} className="flex justify-between gap-4 py-1">
                              <span>
                                {formatDay(e.date)} · {orderQuantity(e.quantity, e.unit)}
                              </span>
                              <span className="tabular-nums">{formatPrice(e.price, e.unit)}</span>
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        {ingredients.length > 0 && (
          <SupplierOrder
            supplier={supplier}
            options={ingredients.map((i) => {
              const last = own.find((p) => p.ingredient_id === i.id)
              return {
                id: i.id,
                name: i.name,
                low: i.stock <= i.min_stock,
                sold: last !== undefined,
                suggestion: last ? orderQuantity(last.quantity, i.unit) : '',
              }
            })}
          />
        )}
      </div>

      {settled.length > 0 && (
        <section className="mt-6">
          <h2 className="text-lg font-bold">Compras de los últimos 12 meses</h2>
          <ul className="mt-2 divide-y divide-stone-200 border border-stone-300 bg-white">
            {settled.map((p) => (
              <PurchaseRow key={p.id} purchase={p} today={now} />
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
