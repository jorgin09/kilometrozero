'use client'

import { useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { createOrder } from '@/lib/cafe/actions'
import { discountAmount, money, PAYMENT_LABELS, sizeNames, sumMoney } from '@/lib/cafe/format'
import type { CafeExtra, CafeMenu, CafeProduct, CafeSize, PaymentMethod } from '@/lib/cafe/types'
import { FIELD, PRIMARY_BUTTON, SECONDARY_BUTTON } from './styles'
import { TicketLink } from './TicketLink'

interface Line {
  key: string
  productName: string
  size: CafeSize
  extras: CafeExtra[]
  notes: string
  quantity: number
}

const unitPrice = (line: Pick<Line, 'size' | 'extras'>) =>
  sumMoney([line.size.price, ...line.extras.map((extra) => extra.price)])

const choiceClass = (selected: boolean) =>
  `min-h-11 border py-2 text-sm font-medium ${
    selected ? 'border-moss-dark bg-moss-dark text-paper' : 'border-stone-300 bg-white hover:border-ink'
  }`

function ProductDialog({
  product,
  extras,
  onAdd,
  onClose,
}: {
  product: CafeProduct
  extras: CafeExtra[]
  onAdd: (line: Omit<Line, 'key' | 'quantity'>) => void
  onClose: () => void
}) {
  const [size, setSize] = useState(product.sizes[0])
  const [selected, setSelected] = useState<CafeExtra[]>([])
  const [notes, setNotes] = useState('')

  function toggle(extra: CafeExtra) {
    setSelected((current) =>
      current.some((e) => e.id === extra.id)
        ? current.filter((e) => e.id !== extra.id)
        : [...current, extra]
    )
  }

  return (
    <dialog
      ref={(node) => {
        if (node && !node.open) node.showModal()
      }}
      onClose={onClose}
      aria-label={product.name}
      className="m-auto w-[calc(100%-2rem)] max-w-lg bg-paper p-6 text-ink backdrop:bg-ink/50"
    >
      <h2 className="text-xl font-bold">{product.name}</h2>

      <h3 className="mt-5 text-sm font-semibold">Tamaño</h3>
      <div className="mt-2 flex flex-wrap gap-2">
        {product.sizes.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={s.id === size.id}
            onClick={() => setSize(s)}
            className={`${choiceClass(s.id === size.id)} px-4`}
          >
            {s.name} · {money(s.price)}
          </button>
        ))}
      </div>

      {product.allows_extras && extras.length > 0 && (
        <>
          <h3 className="mt-5 text-sm font-semibold">Extras</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            {extras.map((extra) => {
              const isSelected = selected.some((e) => e.id === extra.id)
              return (
                <button
                  key={extra.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => toggle(extra)}
                  className={`${choiceClass(isSelected)} px-4`}
                >
                  {extra.name} · +{money(extra.price)}
                </button>
              )
            })}
          </div>
        </>
      )}

      <label className="mt-5 block text-sm font-semibold">
        Nota para preparación
        <input
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          maxLength={200}
          className={`${FIELD} mt-2 font-normal`}
        />
      </label>

      <div className="mt-6 flex gap-3">
        <button type="button" onClick={onClose} className={SECONDARY_BUTTON}>
          Cancelar
        </button>
        <button
          type="button"
          onClick={() =>
            onAdd({ productName: product.name, size, extras: selected, notes: notes.trim() })
          }
          className={`${PRIMARY_BUTTON} flex-1`}
        >
          Agregar · {money(unitPrice({ size, extras: selected }))}
        </button>
      </div>
    </dialog>
  )
}

export function PointOfSale({
  menu,
  registerOpen,
  isOwner,
}: {
  menu: CafeMenu
  registerOpen: boolean
  isOwner: boolean
}) {
  const [savedLines, setLines] = useState<Line[]>([])
  const [product, setProduct] = useState<CafeProduct | null>(null)
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [payment, setPayment] = useState<PaymentMethod>('cash')
  const [customer, setCustomer] = useState('')
  const [received, setReceived] = useState('')
  const [discountId, setDiscountId] = useState('')
  const [discountNote, setDiscountNote] = useState('')
  const [message, setMessage] = useState<{ ok: boolean; text: string; order?: number } | null>(
    null
  )
  const [pending, startTransition] = useTransition()
  // Se conserva mientras el pedido no cambie, para que reintentar tras un
  // corte de conexión no registre la venta dos veces.
  const requestId = useRef<string | null>(null)

  const products = menu.products.filter((p) => p.available && p.sizes.length > 0)
  const extras = menu.extras.filter((e) => e.available)
  const categories = menu.categories.filter((c) => products.some((p) => p.category_id === c.id))
  // Si la categoría elegida desaparece del menú, se vuelve a mostrar todo
  const activeCategory = categories.some((c) => c.id === categoryId) ? categoryId : null

  // Si el menú se actualiza con un pedido a medias, se usan los precios nuevos
  const sizesById = new Map(products.flatMap((p) => p.sizes.map((s) => [s.id, s] as const)))
  const extrasById = new Map(extras.map((e) => [e.id, e] as const))
  const lines = savedLines.map((line) => ({
    ...line,
    size: sizesById.get(line.size.id) ?? line.size,
    extras: line.extras.map((e) => extrasById.get(e.id) ?? e),
  }))
  const discounts = menu.discounts.filter((d) => d.available)
  const discount = discounts.find((d) => d.id === discountId)
  const subtotal = sumMoney(lines.map((line) => unitPrice(line) * line.quantity))
  const discounted = discount ? discountAmount(discount, subtotal) : 0
  const total = sumMoney([subtotal, -discounted])
  const isFree = total === 0
  const change = received === '' ? null : sumMoney([Number(received), -total])

  function editLines(update: (current: Line[]) => Line[]) {
    requestId.current = null
    setMessage(null)
    setLines(update)
  }

  function addLine(line: Omit<Line, 'key' | 'quantity'>) {
    const key = JSON.stringify([line.size.id, line.extras.map((e) => e.id).sort(), line.notes])
    editLines((current) =>
      current.some((l) => l.key === key)
        ? current.map((l) => (l.key === key ? { ...l, quantity: Math.min(l.quantity + 1, 99) } : l))
        : [...current, { ...line, key, quantity: 1 }]
    )
    setProduct(null)
  }

  function changeQuantity(key: string, delta: number) {
    editLines((current) =>
      current
        .map((l) => (l.key === key ? { ...l, quantity: Math.min(l.quantity + delta, 99) } : l))
        .filter((l) => l.quantity > 0)
    )
  }

  function clearDiscount() {
    setDiscountId('')
    setDiscountNote('')
  }

  function submit() {
    requestId.current ??= crypto.randomUUID()
    const id = requestId.current
    startTransition(async () => {
      try {
        const result = await createOrder({
          requestId: id,
          paymentMethod: isFree ? 'cash' : payment,
          customerName: customer,
          expectedTotal: total,
          discountId: discount?.id ?? null,
          discountNote: discount ? discountNote : '',
          items: lines.map((line) => ({
            size_id: line.size.id,
            quantity: line.quantity,
            extra_ids: line.extras.map((e) => e.id),
            notes: line.notes,
          })),
        })
        if (!result.ok) {
          setMessage({ ok: false, text: result.error })
          return
        }
        requestId.current = null
        setLines([])
        setCustomer('')
        setReceived('')
        clearDiscount()
        setPayment('cash')
        setMessage({ ok: true, text: `Pedido #${result.data} registrado`, order: result.data })
      } catch {
        setMessage({
          ok: false,
          text: 'No hubo respuesta. Vuelve a tocar Cobrar sin cambiar el pedido: no se duplicará.',
        })
      }
    })
  }

  return (
    <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_320px] lg:grid-cols-[minmax(0,1fr)_360px]">
      <div>
        <h1 className="sr-only">Vender</h1>
        {categories.length === 0 && (
          <p className="border border-dashed border-stone-300 p-8 text-center text-stone-600">
            No hay productos disponibles.{' '}
            {isOwner ? (
              <Link href="/cafe/menu" className="font-semibold text-ink underline">
                Crear el menú
              </Link>
            ) : (
              'Pide al dueño que complete el menú.'
            )}
          </p>
        )}

        {categories.length > 1 && (
          <div
            role="group"
            aria-label="Filtrar por categoría"
            className="z-10 -mt-4 flex flex-wrap gap-2 bg-paper py-4 md:sticky md:top-16"
          >
            {[{ id: null, name: 'Todo' }, ...categories].map((c) => (
              <button
                key={c.id ?? 'all'}
                aria-pressed={activeCategory === c.id}
                onClick={() => setCategoryId(c.id)}
                className={`${choiceClass(activeCategory === c.id)} px-4`}
              >
                {c.name}
              </button>
            ))}
          </div>
        )}

        <div className="space-y-6">
          {categories
            .filter((c) => activeCategory === null || c.id === activeCategory)
            .map((category) => (
              <section key={category.id}>
                <h2 className="mb-3 text-lg font-bold">{category.name}</h2>
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-4">
                  {products
                    .filter((p) => p.category_id === category.id)
                    .map((p) => {
                      const inOrder = lines
                        .filter((l) => p.sizes.some((s) => s.id === l.size.id))
                        .reduce((n, l) => n + l.quantity, 0)
                      return (
                        <button
                          key={p.id}
                          onClick={() => setProduct(p)}
                          disabled={pending}
                          className={`relative flex min-h-28 flex-col justify-between border bg-white p-4 text-left hover:border-ink active:bg-stone-100 ${
                            inOrder > 0 ? 'border-moss-dark' : 'border-stone-300'
                          }`}
                        >
                          <span className={`text-base font-semibold ${inOrder > 0 ? 'pr-8' : ''}`}>
                            {p.name}
                            <span className="block text-sm font-normal text-stone-600">
                              {sizeNames(p.sizes)}
                            </span>
                          </span>
                          <span className="text-sm text-stone-600">
                            {p.sizes.length > 1 && 'Desde '}
                            {money(Math.min(...p.sizes.map((s) => s.price)))}
                          </span>
                          {inOrder > 0 && (
                            <span
                              aria-label={`${inOrder} en el pedido`}
                              className="absolute right-3 top-3 grid h-7 min-w-7 place-items-center bg-moss-dark px-1.5 text-sm font-bold text-paper"
                            >
                              {inOrder}
                            </span>
                          )}
                        </button>
                      )
                    })}
                </div>
              </section>
            ))}
        </div>
      </div>

      {/* En tableta y laptop ocupa el alto de la pantalla: la lista se desplaza
          y el cobro queda siempre a la vista. */}
      <section className="flex flex-col border border-stone-300 bg-white md:sticky md:top-20 md:h-[calc(100dvh-6rem)]">
        <div className="flex min-h-14 items-center justify-between border-b border-stone-200 px-4">
          <h2 className="text-lg font-bold">Pedido actual</h2>
          {lines.length > 0 && (
            <button
              onClick={() => {
                editLines(() => [])
                clearDiscount()
              }}
              disabled={pending}
              className="min-h-11 text-sm text-red-700 underline disabled:opacity-50"
            >
              Vaciar
            </button>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4">
          {lines.length === 0 ? (
            <p className="py-6 text-sm text-stone-600">Toca un producto para agregarlo.</p>
          ) : (
            <ul className="divide-y divide-stone-200">
              {lines.map((line) => (
                <li key={line.key} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0 text-sm">
                    <p className="font-semibold">
                      {line.productName}{' '}
                      <span className="font-normal text-stone-600">{line.size.name}</span>
                    </p>
                    {line.extras.length > 0 && (
                      <p className="text-stone-600">+ {line.extras.map((e) => e.name).join(', ')}</p>
                    )}
                    {line.notes && <p className="break-words text-amber-800">{line.notes}</p>}
                    <p className="mt-1">{money(sumMoney([unitPrice(line) * line.quantity]))}</p>
                  </div>
                  <div className="flex shrink-0 items-center">
                    <button
                      onClick={() => changeQuantity(line.key, -1)}
                      disabled={pending}
                      aria-label={`Quitar un ${line.productName}`}
                      className="h-11 w-11 border border-stone-300 text-lg active:bg-stone-100"
                    >
                      −
                    </button>
                    <span className="w-9 text-center font-semibold">{line.quantity}</span>
                    <button
                      onClick={() => changeQuantity(line.key, 1)}
                      disabled={pending}
                      aria-label={`Agregar un ${line.productName}`}
                      className="h-11 w-11 border border-stone-300 text-lg active:bg-stone-100"
                    >
                      +
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {!registerOpen && (
          <p className="bg-amber-50 px-4 py-3 text-sm text-amber-900">
            La caja está cerrada.{' '}
            <Link href="/cafe/caja" className="font-semibold underline">
              Abrir caja
            </Link>
          </p>
        )}

        {message && (
          <div
            role={message.ok ? 'status' : 'alert'}
            className={`flex min-h-11 items-center justify-between gap-4 px-4 py-2 text-sm font-semibold ${
              message.ok ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'
            }`}
          >
            <p>{message.text}</p>
            {message.order !== undefined && <TicketLink number={message.order} />}
          </div>
        )}

        {lines.length > 0 && (
          <fieldset disabled={pending} className="space-y-3 border-t border-stone-200 p-4">
            {discounts.length > 0 && (
              <div className={`grid gap-2 ${discount ? 'grid-cols-2' : ''}`}>
                <select
                  aria-label="Descuento"
                  value={discount?.id ?? ''}
                  onChange={(e) => {
                    requestId.current = null
                    setDiscountId(e.target.value)
                  }}
                  className={FIELD}
                >
                  <option value="">Sin descuento</option>
                  {discounts.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.kind === 'percent' ? `${d.value}%` : money(d.value)})
                    </option>
                  ))}
                </select>
                {discount && (
                  <input
                    aria-label="Motivo del descuento"
                    value={discountNote}
                    onChange={(e) => {
                      requestId.current = null
                      setDiscountNote(e.target.value)
                    }}
                    maxLength={200}
                    placeholder="Motivo (opcional)"
                    className={FIELD}
                  />
                )}
              </div>
            )}
            {discount && (
              <p className="flex justify-between text-sm">
                <span>Subtotal {money(subtotal)}</span>
                <span className="font-semibold">Descuento −{money(discounted)}</span>
              </p>
            )}

            {!isFree && (
              <div className="grid grid-cols-[1fr_1fr_1.25fr] gap-2" role="group" aria-label="Forma de pago">
                {(Object.keys(PAYMENT_LABELS) as PaymentMethod[]).map((method) => (
                  <button
                    key={method}
                    type="button"
                    aria-pressed={payment === method}
                    onClick={() => {
                      requestId.current = null
                      setPayment(method)
                    }}
                    className={`${choiceClass(payment === method)} px-1`}
                  >
                    {PAYMENT_LABELS[method]}
                  </button>
                ))}
              </div>
            )}

            <div className={`grid gap-2 ${payment === 'cash' && !isFree ? 'grid-cols-2' : ''}`}>
              <label className="text-sm font-medium">
                Cliente
                <input
                  value={customer}
                  onChange={(e) => {
                    requestId.current = null
                    setCustomer(e.target.value)
                  }}
                  maxLength={80}
                  placeholder="Opcional"
                  className={`${FIELD} mt-1`}
                />
              </label>
              {payment === 'cash' && !isFree && (
                <label className="text-sm font-medium">
                  Recibido (Q)
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    value={received}
                    onChange={(e) => setReceived(e.target.value)}
                    placeholder="Opcional"
                    className={`${FIELD} mt-1`}
                  />
                </label>
              )}
            </div>

            {payment === 'cash' && !isFree && change !== null && (
              <p className={`text-right font-semibold ${change < 0 ? 'text-red-700' : ''}`}>
                {change < 0 ? `Faltan ${money(-change)}` : `Cambio: ${money(change)}`}
              </p>
            )}

            <button
              onClick={submit}
              disabled={!registerOpen}
              className="min-h-14 w-full bg-ink px-5 text-lg font-bold text-paper hover:bg-moss-dark disabled:cursor-not-allowed disabled:bg-stone-300"
            >
              {pending ? 'Registrando...' : isFree ? 'Registrar sin cobro' : `Cobrar ${money(total)}`}
            </button>
          </fieldset>
        )}
      </section>

      {product && (
        <ProductDialog
          key={product.id}
          product={product}
          extras={extras}
          onAdd={addLine}
          onClose={() => setProduct(null)}
        />
      )}
    </div>
  )
}
