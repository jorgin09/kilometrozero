'use client'

import { useRef, useState } from 'react'
import { formatDay, formatQuantity, money, PACKAGES, sumMoney } from '@/lib/cafe/format'
import { cancelPurchase, payPurchase, savePurchase } from '@/lib/cafe/inventory-actions'
import {
  comparePrices,
  describeDue,
  formatPrice,
  type PriceEntry,
  unitPrice,
} from '@/lib/cafe/purchases'
import type {
  CafeIngredient,
  CafePurchase,
  CafeSupplier,
  PurchasePayment,
  StockUnit,
} from '@/lib/cafe/types'
import { ActionButton } from './RowActions'
import { FIELD, PRIMARY_BUTTON, SECONDARY_BUTTON } from './styles'
import { useAction } from './useAction'

const LINK_BUTTON = 'min-h-11 text-sm underline disabled:opacity-50'

const PAYMENTS: Record<PurchasePayment, string> = {
  register: 'Efectivo de la caja',
  other: 'Banco u otro',
  pending: 'Por pagar',
}

const newRow = (ingredient = '') => ({
  key: crypto.randomUUID(),
  ingredient,
  quantity: '',
  pack: 0,
  cost: '',
})

// Lo que costó antes, para notar si subió antes de guardar
function PriceHint({
  prices,
  ingredient,
  supplier,
  price,
}: {
  prices: PriceEntry[]
  ingredient: CafeIngredient
  supplier: string
  price: number
}) {
  const options = comparePrices(prices, ingredient.id)
  const last = options.find((o) => o.supplier_id === supplier)
  const cheapest = options[0]
  const unit = ingredient.unit
  const parts = [
    last && `Última vez aquí: ${formatPrice(last.price, unit)}`,
    cheapest &&
      cheapest.supplier_id !== supplier &&
      (!last || cheapest.price < last.price) &&
      `Más barato: ${formatPrice(cheapest.price, unit)} en ${cheapest.supplier_name}`,
  ].filter(Boolean)
  const rose = last !== undefined && price > last.price
  if (parts.length === 0 && price === 0) return null
  return (
    <p className="w-full text-sm text-stone-600">
      {price > 0 && (
        <strong className={rose ? 'text-red-700' : 'text-ink'}>
          Ahora: {formatPrice(price, unit)}
          {rose && ` (subió ${money(price - last.price)})`}
          {parts.length > 0 && ' · '}
        </strong>
      )}
      {parts.join(' · ')}
    </p>
  )
}

function PurchaseForm({
  suppliers,
  ingredients,
  prices,
  today,
  initialSupplier,
  prefill,
  onDone,
}: {
  suppliers: CafeSupplier[]
  ingredients: CafeIngredient[]
  prices: PriceEntry[]
  today: string
  initialSupplier: string
  prefill: string[]
  onDone: () => void
}) {
  const { pending, error, run } = useAction()
  const [supplier, setSupplier] = useState(initialSupplier)
  const [date, setDate] = useState(today)
  const [document, setDocument] = useState('')
  const [payment, setPayment] = useState<PurchasePayment>('other')
  const [rows, setRows] = useState(() => (prefill.length > 0 ? prefill.map(newRow) : [newRow()]))
  // Reintentar tras un corte de conexión no duplica la compra
  const requestId = useRef<string | null>(null)
  const byId = new Map(ingredients.map((i) => [i.id, i]))
  const total = sumMoney(rows.map((r) => Number(r.cost)))
  const sold = new Set(prices.filter((p) => p.supplier_id === supplier).map((p) => p.ingredient_id))
  const groups = [
    { label: 'Ya le has comprado', items: ingredients.filter((i) => sold.has(i.id)) },
    { label: 'Otros', items: ingredients.filter((i) => !sold.has(i.id)) },
  ].filter((g) => g.items.length > 0)

  const update = (key: string, values: Partial<(typeof rows)[number]>) =>
    setRows((all) => all.map((r) => (r.key === key ? { ...r, ...values } : r)))
  const baseQuantity = (row: (typeof rows)[number], unit: StockUnit) =>
    Math.round(Number(row.quantity) * PACKAGES[unit][row.pack].factor * 1000) / 1000

  return (
    <form
      onChange={() => {
        requestId.current = null
      }}
      onSubmit={(e) => {
        e.preventDefault()
        requestId.current ??= crypto.randomUUID()
        const id = requestId.current
        run(
          () =>
            savePurchase({
              requestId: id,
              supplierId: supplier,
              purchasedOn: date,
              document,
              payment,
              items: rows.map((r) => ({
                ingredient_id: r.ingredient,
                quantity: baseQuantity(r, byId.get(r.ingredient)!.unit),
                cost: Number(r.cost),
              })),
            }),
          onDone
        )
      }}
      className="mt-4 space-y-4 border border-stone-300 bg-white p-4"
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm font-medium">
          Proveedor
          <select
            required
            value={supplier}
            onChange={(e) => setSupplier(e.target.value)}
            className={`${FIELD} mt-1`}
          >
            <option value="" disabled>
              Elige un proveedor
            </option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">
          Fecha
          <input
            type="date"
            required
            max={today}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={`${FIELD} mt-1`}
          />
        </label>
        <label className="text-sm font-medium">
          Factura o recibo
          <input
            value={document}
            maxLength={60}
            onChange={(e) => setDocument(e.target.value)}
            placeholder="Opcional"
            className={`${FIELD} mt-1`}
          />
        </label>
        <label className="text-sm font-medium">
          Pago
          <select
            value={payment}
            onChange={(e) => setPayment(e.target.value as PurchasePayment)}
            className={`${FIELD} mt-1`}
          >
            {(Object.keys(PAYMENTS) as PurchasePayment[]).map((p) => (
              <option key={p} value={p}>
                {PAYMENTS[p]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <ul className="space-y-4 border-t border-stone-200 pt-4 sm:space-y-2">
        {rows.map((row) => {
          const ingredient = byId.get(row.ingredient)
          const packs = ingredient ? PACKAGES[ingredient.unit] : []
          const amount = ingredient ? baseQuantity(row, ingredient.unit) : 0
          return (
            <li key={row.key} className="flex flex-wrap items-center gap-2">
              <select
                required
                aria-label="Ingrediente"
                value={row.ingredient}
                onChange={(e) => update(row.key, { ingredient: e.target.value, pack: 0 })}
                className={`${FIELD} min-w-44 flex-[2]`}
              >
                <option value="" disabled>
                  Ingrediente
                </option>
                {groups.map((g) => (
                  <optgroup key={g.label} label={g.label}>
                    {g.items.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <input
                required
                type="number"
                inputMode="decimal"
                min="0.001"
                step="0.001"
                aria-label="Cantidad"
                placeholder="Cantidad"
                value={row.quantity}
                onChange={(e) => update(row.key, { quantity: e.target.value })}
                className={`${FIELD} max-w-28`}
              />
              <select
                aria-label="Medida"
                value={row.pack}
                disabled={packs.length < 2}
                onChange={(e) => update(row.key, { pack: Number(e.target.value) })}
                className={`${FIELD} max-w-32`}
              >
                {packs.map((p, i) => (
                  <option key={p.label} value={i}>
                    {p.label}
                  </option>
                ))}
              </select>
              <input
                required
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                aria-label="Costo total en quetzales"
                placeholder="Costo Q"
                value={row.cost}
                onChange={(e) => update(row.key, { cost: e.target.value })}
                className={`${FIELD} max-w-28`}
              />
              <button
                type="button"
                disabled={rows.length === 1}
                onClick={() => {
                  requestId.current = null
                  setRows((all) => all.filter((r) => r.key !== row.key))
                }}
                className={`${LINK_BUTTON} text-red-700`}
              >
                Quitar
              </button>
              {ingredient && supplier && (
                <PriceHint
                  prices={prices}
                  ingredient={ingredient}
                  supplier={supplier}
                  price={amount > 0 ? unitPrice(Number(row.cost) / amount, ingredient.unit) : 0}
                />
              )}
            </li>
          )
        })}
      </ul>
      <button
        type="button"
        onClick={() => {
          requestId.current = null
          setRows((all) => [...all, newRow()])
        }}
        className={LINK_BUTTON}
      >
        Agregar ingrediente
      </button>

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3 border-t border-stone-200 pt-4">
        <p className="mr-auto text-lg font-bold">Total {money(total)}</p>
        <button type="button" onClick={onDone} className={SECONDARY_BUTTON}>
          Cancelar
        </button>
        <button disabled={pending} className={PRIMARY_BUTTON}>
          {pending ? 'Guardando...' : 'Registrar compra'}
        </button>
      </div>
    </form>
  )
}

export function PurchaseRow({ purchase: p, today }: { purchase: CafePurchase; today: string }) {
  const { pending, error, run } = useAction()
  const isPending = p.payment === 'pending' && !p.cancelled_at

  return (
    <li className={`p-4 ${p.cancelled_at ? 'text-stone-500' : ''}`}>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1">
        <div className="min-w-48 flex-1">
          <p className="break-words font-semibold">
            #{p.number} · {p.supplier_name}
          </p>
          <p className="text-sm text-stone-600">
            {formatDay(p.purchased_on)}
            {p.document && ` · Factura ${p.document}`}
          </p>
          <ul className="mt-1 text-sm">
            {p.items.map((item) => (
              <li key={item.id}>
                {item.ingredient_name}: {formatQuantity(item.quantity, item.unit)} ·{' '}
                {money(item.cost)}
              </li>
            ))}
          </ul>
        </div>
        <div className="text-right">
          <p className={`text-lg font-bold ${p.cancelled_at ? 'line-through' : ''}`}>
            {money(p.total)}
          </p>
          <p className={`text-sm ${isPending ? 'font-semibold text-red-700' : ''}`}>
            {p.cancelled_at ? 'Anulada' : PAYMENTS[p.payment]}
            {p.due_on && <span className="block">{describeDue(p.due_on, today)}</span>}
          </p>
          {!p.cancelled_at && (
            <div className="mt-2 flex flex-wrap justify-end gap-1">
              {isPending &&
                (['register', 'other'] as const).map((payment) => (
                  <ActionButton
                    key={payment}
                    icon={payment === 'register' ? 'register' : 'bank'}
                    disabled={pending}
                    onClick={() => {
                      const from =
                        payment === 'register'
                          ? 'con efectivo de la caja'
                          : 'por banco u otro medio'
                      if (confirm(`¿Registrar el pago de ${money(p.total)} ${from}?`)) {
                        run(() => payPurchase(p.id, payment))
                      }
                    }}
                  >
                    {payment === 'register' ? 'Pagar de la caja' : 'Pagada por banco'}
                  </ActionButton>
                ))}
              <ActionButton
                icon="cancel"
                danger
                disabled={pending}
                onClick={() => {
                  if (confirm(`¿Anular la compra #${p.number}? Se restará del inventario.`)) {
                    run(() => cancelPurchase(p.id))
                  }
                }}
              >
                Anular
              </ActionButton>
            </div>
          )}
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </li>
  )
}

export function Purchases({
  suppliers,
  ingredients,
  prices,
  pending,
  recent,
  today,
  initialSupplier,
  initialIngredient,
}: {
  suppliers: CafeSupplier[]
  ingredients: CafeIngredient[]
  prices: PriceEntry[]
  pending: CafePurchase[]
  recent: CafePurchase[]
  today: string
  initialSupplier: string | null
  initialIngredient: string | null
}) {
  const low = ingredients.filter((i) => i.stock <= i.min_stock)
  // null: cerrado. Lista de ingredientes con los que empieza la compra.
  const [prefill, setPrefill] = useState<string[] | null>(() => {
    if (initialIngredient) return [initialIngredient]
    if (!initialSupplier) return null
    const sold = prices.filter((p) => p.supplier_id === initialSupplier).map((p) => p.ingredient_id)
    return low.filter((i) => sold.includes(i.id)).map((i) => i.id)
  })
  const overdue = pending.filter((p) => p.due_on && p.due_on < today)

  return (
    <>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <p>
          Por pagar:{' '}
          <strong className={pending.length > 0 ? 'text-red-700' : ''}>
            {money(sumMoney(pending.map((p) => p.total)))}
          </strong>
          {overdue.length > 0 && ` · Vencido: ${money(sumMoney(overdue.map((p) => p.total)))}`}
        </p>
        {prefill === null && (
          <div className="flex flex-wrap gap-3">
            {low.length > 0 && (
              <button onClick={() => setPrefill(low.map((i) => i.id))} className={SECONDARY_BUTTON}>
                Comprar lo que falta ({low.length})
              </button>
            )}
            <button onClick={() => setPrefill([])} className={PRIMARY_BUTTON}>
              Nueva compra
            </button>
          </div>
        )}
      </div>

      {prefill !== null && (
        <PurchaseForm
          suppliers={suppliers}
          ingredients={ingredients}
          prices={prices}
          today={today}
          initialSupplier={initialSupplier ?? ''}
          prefill={prefill}
          onDone={() => setPrefill(null)}
        />
      )}
      {pending.length + recent.length === 0 && prefill === null && (
        <p className="mt-4 border border-dashed border-stone-300 p-8 text-center text-stone-600">
          Todavía no hay compras.
        </p>
      )}
      {[
        { title: 'Por pagar', purchases: pending },
        { title: 'Últimas compras', purchases: recent },
      ].map(
        ({ title, purchases }) =>
          purchases.length > 0 && (
            <section key={title} className="mt-6">
              <h2 className="text-lg font-bold">{title}</h2>
              <ul className="mt-2 divide-y divide-stone-200 border border-stone-300 bg-white">
                {purchases.map((purchase) => (
                  <PurchaseRow key={purchase.id} purchase={purchase} today={today} />
                ))}
              </ul>
            </section>
          )
      )}
    </>
  )
}
