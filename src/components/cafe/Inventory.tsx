'use client'

import { useState } from 'react'
import { formatDateTime, formatQuantity, money } from '@/lib/cafe/format'
import { deleteIngredient, moveStock, saveIngredient } from '@/lib/cafe/inventory-actions'
import type {
  CafeIngredient,
  CafeStockMovement,
  StockAdjustment,
  StockMovementKind,
  StockUnit,
} from '@/lib/cafe/types'
import { FIELD, PRIMARY_BUTTON, SECONDARY_BUTTON } from './styles'
import { useAction } from './useAction'

const LINK_BUTTON = 'min-h-11 text-sm underline disabled:opacity-50'

const ADJUSTMENTS: Record<StockAdjustment, { label: string; quantity: string }> = {
  waste: { label: 'Merma', quantity: 'Cantidad perdida' },
  count: { label: 'Conteo', quantity: 'Cantidad que hay' },
}

const MOVEMENT_LABELS: Record<StockMovementKind, string> = {
  purchase: 'Compra',
  waste: 'Merma',
  count: 'Conteo',
}

const UNIT_LABELS: Record<StockUnit, string> = {
  g: 'Gramos (g)',
  ml: 'Mililitros (ml)',
  unidad: 'Unidades',
}

const isLow = (i: CafeIngredient) => i.stock <= i.min_stock

function ErrorText({ children }: { children: string | null }) {
  if (!children) return null
  return (
    <p role="alert" className="text-sm text-red-700">
      {children}
    </p>
  )
}

function MoveForm({
  ingredient,
  kind,
  onDone,
}: {
  ingredient: CafeIngredient
  kind: StockAdjustment
  onDone: () => void
}) {
  const { pending, error, run } = useAction()
  const [quantity, setQuantity] = useState('')
  const [note, setNote] = useState('')

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        run(
          () =>
            moveStock(ingredient.id, {
              kind,
              quantity: Number(quantity),
              note,
            }),
          onDone
        )
      }}
      className="mt-3 flex flex-wrap items-end gap-3 border-t border-stone-200 pt-3"
    >
      <label className="w-40 text-sm font-medium">
        {ADJUSTMENTS[kind].quantity} ({ingredient.unit})
        <input
          autoFocus
          type="number"
          inputMode="decimal"
          min="0"
          step="0.001"
          required
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          className={`${FIELD} mt-1`}
        />
      </label>
      <label className="min-w-40 flex-1 text-sm font-medium">
        Nota
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={200}
          placeholder="Opcional"
          className={`${FIELD} mt-1`}
        />
      </label>
      <button disabled={pending} className={PRIMARY_BUTTON}>
        {pending ? 'Guardando...' : `Registrar ${ADJUSTMENTS[kind].label.toLowerCase()}`}
      </button>
      <button type="button" onClick={onDone} className={SECONDARY_BUTTON}>
        Cancelar
      </button>
      <ErrorText>{error}</ErrorText>
    </form>
  )
}

function IngredientForm({
  ingredient,
  onDone,
}: {
  ingredient: CafeIngredient | null
  onDone: () => void
}) {
  const { pending, error, run } = useAction()
  const [name, setName] = useState(ingredient?.name ?? '')
  const [unit, setUnit] = useState<StockUnit>(ingredient?.unit ?? 'g')
  const [min, setMin] = useState(ingredient ? String(ingredient.min_stock) : '')

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        run(
          () => saveIngredient(ingredient?.id ?? null, { name, unit, min_stock: Number(min) }),
          onDone
        )
      }}
      className="flex flex-wrap items-end gap-3 p-4"
    >
      <label className="min-w-40 flex-1 text-sm font-medium">
        Ingrediente
        <input
          autoFocus
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Café en grano"
          className={`${FIELD} mt-1`}
        />
      </label>
      <label className="w-40 text-sm font-medium">
        Se mide en
        <select
          value={unit}
          onChange={(e) => setUnit(e.target.value as StockUnit)}
          className={`${FIELD} mt-1`}
        >
          {(Object.keys(UNIT_LABELS) as StockUnit[]).map((u) => (
            <option key={u} value={u}>
              {UNIT_LABELS[u]}
            </option>
          ))}
        </select>
      </label>
      <label className="w-36 text-sm font-medium">
        Avisar al llegar a
        <input
          type="number"
          inputMode="decimal"
          min="0"
          step="0.001"
          required
          value={min}
          onChange={(e) => setMin(e.target.value)}
          className={`${FIELD} mt-1`}
        />
      </label>
      <button disabled={pending} className={PRIMARY_BUTTON}>
        {pending ? 'Guardando...' : 'Guardar'}
      </button>
      <button type="button" onClick={onDone} className={SECONDARY_BUTTON}>
        Cancelar
      </button>
      <ErrorText>{error}</ErrorText>
    </form>
  )
}

function IngredientRow({ ingredient: i }: { ingredient: CafeIngredient }) {
  const { pending, error, run } = useAction()
  const [open, setOpen] = useState<StockAdjustment | 'edit' | null>(null)
  const close = () => setOpen(null)

  if (open === 'edit') {
    return (
      <li>
        <IngredientForm ingredient={i} onDone={close} />
      </li>
    )
  }

  return (
    <li className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <div className="min-w-44 flex-1">
          <p className="break-words font-semibold">{i.name}</p>
          <p className="text-sm text-stone-600">
            {/* Por 1000 g o ml: por gramo saldrían fracciones de centavo */}
            {i.cost > 0 &&
              (i.unit === 'unidad'
                ? `${money(i.cost)} c/u`
                : `${money(i.cost * 1000)} por ${i.unit === 'g' ? 'kg' : 'litro'}`)}
            {i.cost > 0 && ' · '}Mínimo {formatQuantity(i.min_stock, i.unit)}
          </p>
        </div>
        <p className={`text-lg font-bold ${isLow(i) ? 'text-red-700' : ''}`}>
          {formatQuantity(i.stock, i.unit)}
          {isLow(i) && <span className="block text-right text-sm font-semibold">Por comprar</span>}
        </p>
        <div className="flex flex-wrap gap-x-4">
          {(Object.keys(ADJUSTMENTS) as StockAdjustment[]).map((kind) => (
            <button
              key={kind}
              aria-expanded={open === kind}
              onClick={() => setOpen(open === kind ? null : kind)}
              className={LINK_BUTTON}
            >
              {ADJUSTMENTS[kind].label}
            </button>
          ))}
          <button onClick={() => setOpen('edit')} className={LINK_BUTTON}>
            Editar
          </button>
          <button
            disabled={pending}
            onClick={() => {
              if (confirm(`¿Eliminar "${i.name}" y su historial de movimientos?`)) {
                run(() => deleteIngredient(i.id))
              }
            }}
            className={`${LINK_BUTTON} text-red-700`}
          >
            Eliminar
          </button>
        </div>
      </div>
      <ErrorText>{error}</ErrorText>
      {open && <MoveForm key={open} ingredient={i} kind={open} onDone={close} />}
    </li>
  )
}

export function Inventory({
  ingredients,
  movements,
}: {
  ingredients: CafeIngredient[]
  movements: CafeStockMovement[]
}) {
  const [adding, setAdding] = useState(false)
  const byId = new Map(ingredients.map((i) => [i.id, i]))
  const low = ingredients.filter(isLow).length
  const value = ingredients.reduce((sum, i) => sum + Math.max(i.stock, 0) * i.cost, 0)
  // Lo que hay que comprar va primero
  const sorted = [...ingredients].sort((a, b) => Number(isLow(b)) - Number(isLow(a)))

  return (
    <>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <p>
          <strong className={low > 0 ? 'text-red-700' : ''}>{low} por comprar</strong> · Valor del
          inventario: <strong>{money(value)}</strong>
        </p>
        <button onClick={() => setAdding(true)} className={PRIMARY_BUTTON}>
          Nuevo ingrediente
        </button>
      </div>

      {adding && (
        <div className="mt-4 border border-stone-300 bg-white">
          <IngredientForm ingredient={null} onDone={() => setAdding(false)} />
        </div>
      )}
      {ingredients.length === 0 ? (
        !adding && (
          <p className="mt-4 border border-dashed border-stone-300 p-8 text-center text-stone-600">
            Empieza agregando tus ingredientes. Después podrás armar las recetas.
          </p>
        )
      ) : (
        <ul className="mt-4 divide-y divide-stone-200 border border-stone-300 bg-white">
          {sorted.map((ingredient) => (
            <IngredientRow key={ingredient.id} ingredient={ingredient} />
          ))}
        </ul>
      )}

      {movements.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg font-bold">Últimos movimientos</h2>
          <ul className="mt-2 divide-y divide-stone-200 border border-stone-300 bg-white text-sm">
            {movements.map((m) => {
              const ingredient = byId.get(m.ingredient_id)
              return (
                ingredient && (
                  <li key={m.id} className="flex flex-wrap justify-between gap-x-6 px-4 py-3">
                    <span className="min-w-0 break-words">
                      <strong>{MOVEMENT_LABELS[m.kind]}</strong> · {ingredient.name}
                      {m.note && ` · ${m.note}`}
                      <span className="block text-stone-600">
                        {formatDateTime(m.created_at)} · {m.created_by_name}
                      </span>
                    </span>
                    <span className="font-semibold tabular-nums">
                      {m.quantity > 0 ? '+' : ''}
                      {formatQuantity(m.quantity, ingredient.unit)}
                    </span>
                  </li>
                )
              )
            })}
          </ul>
        </section>
      )}
    </>
  )
}
