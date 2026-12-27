'use client'

import { useState } from 'react'
import { formatQuantity, money } from '@/lib/cafe/format'
import { saveRecipe } from '@/lib/cafe/inventory-actions'
import type { CafeIngredient, CafeMenu, CafeRecipeItem } from '@/lib/cafe/types'
import { ActionButton } from './RowActions'
import { FIELD, PRIMARY_BUTTON, SECONDARY_BUTTON } from './styles'
import { useAction } from './useAction'

type Target = { sizeId: string } | { extraId: string }
type Item = Pick<CafeRecipeItem, 'ingredient_id' | 'quantity'>

function RecipeForm({
  target,
  items,
  ingredients,
  onDone,
}: {
  target: Target
  items: Item[]
  ingredients: CafeIngredient[]
  onDone: () => void
}) {
  const { pending, error, run } = useAction()
  const [rows, setRows] = useState(() =>
    (items.length > 0 ? items : [{ ingredient_id: '', quantity: '' }]).map((item) => ({
      key: crypto.randomUUID(),
      ingredient: item.ingredient_id,
      quantity: String(item.quantity),
    }))
  )
  const update = (key: string, values: Partial<(typeof rows)[number]>) =>
    setRows((all) => all.map((r) => (r.key === key ? { ...r, ...values } : r)))

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        run(
          () =>
            saveRecipe(
              target,
              rows.map((r) => ({ ingredient_id: r.ingredient, quantity: Number(r.quantity) }))
            ),
          onDone
        )
      }}
      className="mt-3 max-w-xl space-y-2"
    >
      {rows.map((row) => (
        <div key={row.key} className="flex items-center gap-2">
          <select
            required
            aria-label="Ingrediente"
            value={row.ingredient}
            onChange={(e) => update(row.key, { ingredient: e.target.value })}
            className={FIELD}
          >
            <option value="" disabled>
              Ingrediente
            </option>
            {ingredients.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name} ({i.unit})
              </option>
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
          <button
            type="button"
            onClick={() => setRows((all) => all.filter((r) => r.key !== row.key))}
            className="min-h-11 text-sm text-red-700 underline"
          >
            Quitar
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() =>
          setRows((all) => [...all, { key: crypto.randomUUID(), ingredient: '', quantity: '' }])
        }
        className="min-h-11 text-sm underline"
      >
        Agregar ingrediente
      </button>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <button disabled={pending} className={PRIMARY_BUTTON}>
          {pending ? 'Guardando...' : 'Guardar receta'}
        </button>
        <button type="button" onClick={onDone} className={SECONDARY_BUTTON}>
          Cancelar
        </button>
      </div>
    </form>
  )
}

function RecipeRow({
  label,
  price,
  target,
  items,
  ingredients,
}: {
  label: string
  price: number
  target: Target
  items: Item[]
  ingredients: CafeIngredient[]
}) {
  const [editing, setEditing] = useState(false)
  const byId = new Map(ingredients.map((i) => [i.id, i]))
  const cost = items.reduce(
    (sum, item) => sum + item.quantity * (byId.get(item.ingredient_id)?.cost ?? 0),
    0
  )

  return (
    <li className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <div className="min-w-48 flex-1">
          <p className="font-semibold">{label}</p>
          <p className="text-sm text-stone-600">
            {items.length === 0
              ? 'Sin receta: no descuenta inventario'
              : items
                  .map((item) => {
                    const i = byId.get(item.ingredient_id)
                    return i && `${i.name} ${formatQuantity(item.quantity, i.unit)}`
                  })
                  .join(' · ')}
          </p>
        </div>
        {cost > 0 && (
          <dl className="flex gap-5 text-right text-sm">
            <div>
              <dt className="text-stone-600">Precio</dt>
              <dd className="font-semibold">{money(price)}</dd>
            </div>
            <div>
              <dt className="text-stone-600">Costo</dt>
              <dd className="font-semibold">{money(cost)}</dd>
            </div>
            <div>
              <dt className="text-stone-600">Ganancia</dt>
              <dd className={`font-semibold ${price < cost ? 'text-red-700' : ''}`}>
                {money(price - cost)}
                {price > 0 && ` (${Math.round(((price - cost) / price) * 100)}%)`}
              </dd>
            </div>
          </dl>
        )}
        {!editing && (
          <ActionButton
            icon={items.length > 0 ? 'edit' : 'recipes'}
            onClick={() => setEditing(true)}
          >
            {items.length > 0 ? 'Editar receta' : 'Crear receta'}
          </ActionButton>
        )}
      </div>
      {editing && (
        <RecipeForm
          target={target}
          items={items}
          ingredients={ingredients}
          onDone={() => setEditing(false)}
        />
      )}
    </li>
  )
}

export function RecipeEditor({
  menu,
  ingredients,
  recipes,
}: {
  menu: CafeMenu
  ingredients: CafeIngredient[]
  recipes: CafeRecipeItem[]
}) {
  const list = 'mt-2 divide-y divide-stone-200 border border-stone-300 bg-white'

  return (
    <div className="mt-6 space-y-8">
      {menu.categories.map((category) => {
        const products = menu.products.filter((p) => p.category_id === category.id)
        return (
          products.length > 0 && (
            <section key={category.id}>
              <h2 className="text-lg font-bold">{category.name}</h2>
              <ul className={list}>
                {products.flatMap((product) =>
                  product.sizes.map((size) => (
                    <RecipeRow
                      key={size.id}
                      label={`${product.name} ${size.name}`}
                      price={size.price}
                      target={{ sizeId: size.id }}
                      items={recipes.filter((r) => r.size_id === size.id)}
                      ingredients={ingredients}
                    />
                  ))
                )}
              </ul>
            </section>
          )
        )
      })}
      {menu.extras.length > 0 && (
        <section>
          <h2 className="text-lg font-bold">Extras</h2>
          <ul className={list}>
            {menu.extras.map((extra) => (
              <RecipeRow
                key={extra.id}
                label={extra.name}
                price={extra.price}
                target={{ extraId: extra.id }}
                items={recipes.filter((r) => r.extra_id === extra.id)}
                ingredients={ingredients}
              />
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
