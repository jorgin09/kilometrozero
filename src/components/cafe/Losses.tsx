'use client'

import { useRef, useState } from 'react'
import { formatDateTime, formatQuantity, LOSS_REASONS, money, PACKAGES } from '@/lib/cafe/format'
import { cancelLoss, registerLoss } from '@/lib/cafe/inventory-actions'
import type { CafeIngredient, CafeLoss, CafeMenu, LossReason } from '@/lib/cafe/types'
import { ActionButton } from './RowActions'
import { FIELD, PRIMARY_BUTTON } from './styles'
import { useAction } from './useAction'

type Ingredient = Pick<CafeIngredient, 'id' | 'name' | 'unit'>

const KINDS = { product: 'Producto preparado', ingredient: 'Ingrediente' }

function LossForm({
  menu,
  ingredients,
  initialIngredient,
}: {
  menu: CafeMenu
  ingredients: Ingredient[]
  initialIngredient: string | null
}) {
  const { pending, error, run } = useAction()
  const [kind, setKind] = useState<keyof typeof KINDS>(initialIngredient ? 'ingredient' : 'product')
  const [item, setItem] = useState(initialIngredient ?? '')
  const [quantity, setQuantity] = useState(initialIngredient ? '' : '1')
  const [factor, setFactor] = useState(1)
  const [reason, setReason] = useState<LossReason | ''>('')
  const [note, setNote] = useState('')
  const [saved, setSaved] = useState(false)
  // Reintentar tras un corte de conexión no duplica el registro
  const requestId = useRef<string | null>(null)
  const ingredient = kind === 'ingredient' ? ingredients.find((i) => i.id === item) : undefined

  function reset(next: keyof typeof KINDS) {
    requestId.current = null
    setKind(next)
    setItem('')
    setQuantity(next === 'product' ? '1' : '')
    setFactor(1)
    setReason('')
    setNote('')
  }

  return (
    <form
      onChange={() => {
        requestId.current = null
        setSaved(false)
      }}
      onSubmit={(e) => {
        e.preventDefault()
        if (!reason) return
        requestId.current ??= crypto.randomUUID()
        const loss = {
          requestId: requestId.current,
          sizeId: kind === 'product' ? item : null,
          ingredientId: kind === 'ingredient' ? item : null,
          quantity: Math.round(Number(quantity) * factor * 1000) / 1000,
          reason,
          note,
        }
        run(
          () => registerLoss(loss),
          () => {
            reset(kind)
            setSaved(true)
          }
        )
      }}
      className="mt-4 space-y-4 border border-stone-300 bg-white p-4"
    >
      <div role="group" aria-label="Qué se perdió" className="flex flex-wrap gap-2">
        {(Object.keys(KINDS) as (keyof typeof KINDS)[]).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={kind === k}
            onClick={() => {
              reset(k)
              setSaved(false)
            }}
            className={`min-h-11 border px-4 text-sm font-medium ${
              kind === k
                ? 'border-moss-dark bg-moss-dark text-paper'
                : 'border-stone-300 bg-white hover:border-ink'
            }`}
          >
            {KINDS[k]}
          </button>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-[2fr_1.3fr_1.5fr_2fr]">
        <label className="text-sm font-medium">
          {KINDS[kind]}
          <select
            required
            value={item}
            onChange={(e) => {
              setItem(e.target.value)
              setFactor(1)
            }}
            className={`${FIELD} mt-1`}
          >
            <option value="" disabled>
              Elige uno
            </option>
            {kind === 'ingredient'
              ? ingredients.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))
              : menu.categories.map((c) => (
                  <optgroup key={c.id} label={c.name}>
                    {menu.products
                      .filter((p) => p.category_id === c.id)
                      .flatMap((p) =>
                        p.sizes.map((s) => (
                          <option key={s.id} value={s.id}>
                            {p.name} · {s.name}
                          </option>
                        ))
                      )}
                  </optgroup>
                ))}
          </select>
        </label>
        <div className="flex items-end gap-2">
          <label className="min-w-0 flex-1 text-sm font-medium">
            Cantidad
            <input
              type="number"
              inputMode={kind === 'product' ? 'numeric' : 'decimal'}
              min={kind === 'product' ? 1 : 0.001}
              max={kind === 'product' ? 99 : undefined}
              step={kind === 'product' ? 1 : 0.001}
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className={`${FIELD} mt-1`}
            />
          </label>
          {ingredient && (
            <select
              aria-label="Medida"
              value={factor}
              onChange={(e) => setFactor(Number(e.target.value))}
              className={`${FIELD} w-auto!`}
            >
              {PACKAGES[ingredient.unit].map((p) => (
                <option key={p.label} value={p.factor}>
                  {p.label}
                </option>
              ))}
            </select>
          )}
        </div>
        <label className="text-sm font-medium">
          Motivo
          <select
            required
            value={reason}
            onChange={(e) => setReason(e.target.value as LossReason)}
            className={`${FIELD} mt-1`}
          >
            <option value="" disabled>
              Elige uno
            </option>
            {(Object.keys(LOSS_REASONS) as LossReason[]).map((r) => (
              <option key={r} value={r}>
                {LOSS_REASONS[r]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">
          Nota
          <input
            value={note}
            required={reason === 'other'}
            maxLength={200}
            onChange={(e) => setNote(e.target.value)}
            placeholder={reason === 'other' ? '¿Qué pasó?' : 'Opcional'}
            className={`${FIELD} mt-1`}
          />
        </label>
      </div>

      <p className="text-sm text-stone-600">
        {kind === 'product'
          ? 'Se descuentan todos los ingredientes de su receta. Si el pedido se anuló cuando ya se estaba preparando, no lo registres: sus ingredientes ya se descontaron.'
          : 'Se descuenta solo este ingrediente.'}
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <button disabled={pending} className={PRIMARY_BUTTON}>
          {pending ? 'Guardando...' : 'Registrar pérdida'}
        </button>
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        {saved && (
          <p role="status" className="text-sm font-medium text-moss-dark">
            Pérdida registrada.
          </p>
        )}
      </div>
    </form>
  )
}

function LossRow({ loss: l, isOwner }: { loss: CafeLoss; isOwner: boolean }) {
  const { pending, error, run } = useAction()
  return (
    <li className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1 p-4">
      <div className="min-w-52 flex-1 break-words">
        <p className={`font-semibold ${l.cancelled_at ? 'line-through' : ''}`}>
          {l.item_name} · {formatQuantity(l.quantity, l.unit)}
        </p>
        <p className="text-sm">
          {LOSS_REASONS[l.reason]}
          {l.note && ` · ${l.note}`}
        </p>
        <p className="text-sm text-stone-600">
          {formatDateTime(l.created_at)} · {l.created_by_name}
        </p>
      </div>
      <div className="text-right">
        {isOwner && (
          <p className={`font-bold ${l.cancelled_at ? 'line-through' : ''}`}>
            {l.cost == null ? 'Sin costo' : money(l.cost)}
          </p>
        )}
        {l.cancelled_at ? (
          <p className="text-sm text-red-700">Anulada por {l.cancelled_by_name}</p>
        ) : (
          isOwner && (
            <ActionButton
              icon="cancel"
              danger
              disabled={pending}
              onClick={() => {
                if (confirm(`¿Anular la pérdida de "${l.item_name}"? Regresa al inventario.`)) {
                  run(() => cancelLoss(l.id))
                }
              }}
            >
              Anular
            </ActionButton>
          )
        )}
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
      </div>
    </li>
  )
}

export function Losses({
  menu,
  ingredients,
  losses,
  isOwner,
  initialIngredient,
}: {
  menu: CafeMenu
  ingredients: Ingredient[]
  losses: CafeLoss[]
  isOwner: boolean
  initialIngredient: string | null
}) {
  return (
    <>
      <LossForm menu={menu} ingredients={ingredients} initialIngredient={initialIngredient} />
      <h2 className="mt-8 text-lg font-bold">{isOwner ? 'Últimas pérdidas' : 'Pérdidas de hoy'}</h2>
      {losses.length === 0 ? (
        <p className="mt-2 text-stone-600">
          {isOwner ? 'No hay pérdidas registradas.' : 'Hoy no hay pérdidas registradas.'}
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-stone-200 border border-stone-300 bg-white">
          {losses.map((loss) => (
            <LossRow key={loss.id} loss={loss} isOwner={isOwner} />
          ))}
        </ul>
      )}
    </>
  )
}
