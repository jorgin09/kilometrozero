'use client'

import { useState } from 'react'
import {
  deleteMenuItem,
  saveCategory,
  saveDiscount,
  saveExtra,
  saveProduct,
} from '@/lib/cafe/actions'
import { money, SINGLE_SIZE } from '@/lib/cafe/format'
import type { CafeCategory, CafeDiscount, CafeExtra, CafeMenu, CafeProduct } from '@/lib/cafe/types'
import { ActionButton, RowActions } from './RowActions'
import { SectionTitle } from './SectionIcon'
import { FIELD, PRIMARY_BUTTON, SECONDARY_BUTTON } from './styles'
import { useAction } from './useAction'

const CHECKBOX = 'h-5 w-5 accent-moss-dark'
const LINK_BUTTON = 'min-h-11 px-1 text-sm underline disabled:opacity-50'

function ErrorText({ children }: { children: string | null }) {
  if (!children) return null
  return (
    <p role="alert" className="text-sm text-red-700">
      {children}
    </p>
  )
}

function ProductForm({
  product,
  categories,
  onDone,
}: {
  product: CafeProduct | null
  categories: CafeCategory[]
  onDone: () => void
}) {
  const { pending, error, run } = useAction()
  const [name, setName] = useState(product?.name ?? '')
  const [categoryId, setCategoryId] = useState(product?.category_id ?? categories[0].id)
  const [available, setAvailable] = useState(product?.available ?? true)
  const [allowsExtras, setAllowsExtras] = useState(product?.allows_extras ?? true)
  const [sizes, setSizes] = useState(() =>
    product
      ? product.sizes.map((s) => ({ key: s.id, id: s.id, name: s.name, price: String(s.price) }))
      : [{ key: 'new-0', id: undefined as string | undefined, name: SINGLE_SIZE, price: '' }]
  )

  function editSize(key: string, values: { name?: string; price?: string }) {
    setSizes((current) => current.map((s) => (s.key === key ? { ...s, ...values } : s)))
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        run(
          () =>
            saveProduct({
              id: product?.id ?? null,
              categoryId,
              name,
              available,
              allowsExtras,
              sizes: sizes.map((s) => ({ id: s.id, name: s.name, price: Number(s.price) })),
            }),
          onDone
        )
      }}
      className="space-y-4 border border-ink bg-white p-4"
    >
      <h3 className="font-bold">{product ? 'Editar producto' : 'Nuevo producto'}</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium">
          Nombre
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            autoFocus
            className={`${FIELD} mt-1`}
          />
        </label>
        <label className="text-sm font-medium">
          Categoría
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className={`${FIELD} mt-1`}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div>
        <p className="text-sm font-medium">Tamaños y precios</p>
        {sizes.map((size) => (
          <div key={size.key} className="mt-2 flex items-center gap-2">
            <input
              value={size.name}
              onChange={(e) => editSize(size.key, { name: e.target.value })}
              required
              placeholder="12 oz"
              aria-label="Tamaño"
              className={FIELD}
            />
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={size.price}
              onChange={(e) => editSize(size.key, { price: e.target.value })}
              required
              placeholder="Precio (Q)"
              aria-label="Precio en quetzales"
              className={FIELD}
            />
            <button
              type="button"
              disabled={sizes.length === 1}
              onClick={() => setSizes((current) => current.filter((s) => s.key !== size.key))}
              className={LINK_BUTTON}
            >
              Quitar
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            setSizes((current) => [
              ...current,
              { key: crypto.randomUUID(), id: undefined, name: '', price: '' },
            ])
          }
          className={LINK_BUTTON}
        >
          Agregar tamaño
        </button>
      </div>

      <div className="flex flex-wrap gap-6 text-sm">
        <label className="flex min-h-11 items-center gap-2">
          <input
            type="checkbox"
            checked={available}
            onChange={(e) => setAvailable(e.target.checked)}
            className={CHECKBOX}
          />
          Disponible para vender
        </label>
        <label className="flex min-h-11 items-center gap-2">
          <input
            type="checkbox"
            checked={allowsExtras}
            onChange={(e) => setAllowsExtras(e.target.checked)}
            className={CHECKBOX}
          />
          Admite extras
        </label>
      </div>

      <ErrorText>{error}</ErrorText>
      <div className="flex gap-3">
        <button disabled={pending} className={PRIMARY_BUTTON}>
          {pending ? 'Guardando...' : 'Guardar'}
        </button>
        <button type="button" onClick={onDone} className={SECONDARY_BUTTON}>
          Cancelar
        </button>
      </div>
    </form>
  )
}

function ProductRow({ product, onEdit }: { product: CafeProduct; onEdit: () => void }) {
  const { pending, error, run } = useAction()

  return (
    <li className="p-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <div className="min-w-40 flex-1">
          <p className="font-medium">
            {product.name}
            {!product.available && (
              <span className="ml-2 text-sm font-normal text-red-700">No disponible</span>
            )}
          </p>
          <p className="text-sm text-stone-600">
            {product.sizes.map((s) => `${s.name} ${money(s.price)}`).join(' · ')}
          </p>
        </div>
        <RowActions
          name={product.name}
          disabled={pending}
          actions={[
            {
              label: product.available ? 'Marcar agotado' : 'Volver a vender',
              icon: product.available ? 'cancel' : 'sell',
              onSelect: () =>
                run(() =>
                  saveProduct({
                    id: product.id,
                    categoryId: product.category_id,
                    name: product.name,
                    available: !product.available,
                    allowsExtras: product.allows_extras,
                    sizes: product.sizes,
                  })
                ),
            },
            { label: 'Editar', icon: 'edit', onSelect: onEdit },
            {
              label: 'Eliminar',
              icon: 'delete',
              danger: true,
              onSelect: () => {
                if (
                  confirm(
                    `¿Eliminar "${product.name}" del menú? Las ventas anteriores se conservan.`
                  )
                ) {
                  run(() => deleteMenuItem('product', product.id))
                }
              },
            },
          ]}
        />
      </div>
      <ErrorText>{error}</ErrorText>
    </li>
  )
}

function CategoryRow({ category }: { category: CafeCategory }) {
  const { pending, error, run } = useAction()

  return (
    <div className="mb-2">
      <div className="flex items-center gap-4">
        <h3 className="mr-auto font-semibold">{category.name}</h3>
        <RowActions
          name={category.name}
          disabled={pending}
          actions={[
            {
              label: 'Renombrar',
              icon: 'edit',
              onSelect: () => {
                const name = prompt('Nombre de la categoría', category.name)
                if (name !== null) run(() => saveCategory(category.id, name))
              },
            },
            {
              label: 'Eliminar',
              icon: 'delete',
              danger: true,
              onSelect: () => {
                if (confirm(`¿Eliminar la categoría "${category.name}"?`)) {
                  run(() => deleteMenuItem('category', category.id))
                }
              },
            },
          ]}
        />
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  )
}

function NewCategory() {
  const { pending, error, run } = useAction()
  const [name, setName] = useState('')

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        run(
          () => saveCategory(null, name),
          () => setName('')
        )
      }}
    >
      <label className="block text-sm font-medium">
        Nueva categoría
        <span className="mt-1 flex gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            placeholder="Bebidas calientes"
            className={FIELD}
          />
          <button disabled={pending} className={SECONDARY_BUTTON}>
            Agregar
          </button>
        </span>
      </label>
      <ErrorText>{error}</ErrorText>
    </form>
  )
}

function ExtraForm({ extra }: { extra: CafeExtra | null }) {
  const { pending, error, run } = useAction()
  const [name, setName] = useState(extra?.name ?? '')
  const [price, setPrice] = useState(extra ? String(extra.price) : '')
  const [available, setAvailable] = useState(extra?.available ?? true)
  const changed =
    !extra || name !== extra.name || Number(price) !== extra.price || available !== extra.available

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        run(
          () => saveExtra(extra?.id ?? null, { name, price: Number(price), available }),
          () => {
            if (!extra) {
              setName('')
              setPrice('')
            }
          }
        )
      }}
      className="py-3"
    >
      <div className="flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          placeholder="Leche de avena"
          aria-label="Nombre del extra"
          className={FIELD}
        />
        <input
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          required
          placeholder="Q"
          aria-label="Precio del extra en quetzales"
          className={`${FIELD} max-w-24`}
        />
      </div>
      <div className="mt-2 flex items-center gap-1 text-sm">
        {extra && (
          <label className="mr-auto flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              checked={available}
              onChange={(e) => setAvailable(e.target.checked)}
              className={CHECKBOX}
            />
            Disponible
          </label>
        )}
        <ActionButton type="submit" icon="save" disabled={pending || !changed}>
          {extra ? 'Guardar' : 'Agregar extra'}
        </ActionButton>
        {extra && (
          <ActionButton
            icon="delete"
            danger
            disabled={pending}
            onClick={() => {
              if (confirm(`¿Eliminar el extra "${extra.name}"?`)) {
                run(() => deleteMenuItem('extra', extra.id))
              }
            }}
          >
            Eliminar
          </ActionButton>
        )}
      </div>
      <ErrorText>{error}</ErrorText>
    </form>
  )
}

function DiscountForm({ discount }: { discount: CafeDiscount | null }) {
  const { pending, error, run } = useAction()
  const [name, setName] = useState(discount?.name ?? '')
  const [kind, setKind] = useState<CafeDiscount['kind']>(discount?.kind ?? 'percent')
  const [value, setValue] = useState(discount ? String(discount.value) : '')
  const [baristas, setBaristas] = useState(discount ? !discount.owner_only : false)
  const [available, setAvailable] = useState(discount?.available ?? true)
  const changed =
    !discount ||
    name !== discount.name ||
    kind !== discount.kind ||
    Number(value) !== discount.value ||
    baristas === discount.owner_only ||
    available !== discount.available

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        run(
          () =>
            saveDiscount(discount?.id ?? null, {
              name,
              kind,
              value: Number(value),
              owner_only: !baristas,
              available,
            }),
          () => {
            if (!discount) {
              setName('')
              setValue('')
              setBaristas(false)
            }
          }
        )
      }}
      className="py-3"
    >
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
        placeholder="Cortesía"
        aria-label="Nombre del descuento"
        className={FIELD}
      />
      <div className="mt-2 flex gap-2">
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as CafeDiscount['kind'])}
          aria-label="Tipo de descuento"
          className={FIELD}
        >
          <option value="percent">Porcentaje</option>
          <option value="amount">Quetzales</option>
        </select>
        <input
          type="number"
          inputMode="decimal"
          min={kind === 'percent' ? 1 : 0.01}
          max={kind === 'percent' ? 100 : undefined}
          step={kind === 'percent' ? 1 : 0.01}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          required
          placeholder={kind === 'percent' ? '%' : 'Q'}
          aria-label="Valor del descuento"
          className={`${FIELD} max-w-24`}
        />
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={baristas}
          onChange={(e) => setBaristas(e.target.checked)}
          className={CHECKBOX}
        />
        Los baristas lo pueden usar
      </label>
      <div className="mt-2 flex items-center gap-1 text-sm">
        {discount && (
          <label className="mr-auto flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              checked={available}
              onChange={(e) => setAvailable(e.target.checked)}
              className={CHECKBOX}
            />
            Disponible
          </label>
        )}
        <ActionButton type="submit" icon="save" disabled={pending || !changed}>
          {discount ? 'Guardar' : 'Agregar descuento'}
        </ActionButton>
        {discount && (
          <ActionButton
            icon="delete"
            danger
            disabled={pending}
            onClick={() => {
              if (confirm(`¿Eliminar el descuento "${discount.name}"?`)) {
                run(() => deleteMenuItem('discount', discount.id))
              }
            }}
          >
            Eliminar
          </ActionButton>
        )}
      </div>
      <ErrorText>{error}</ErrorText>
    </form>
  )
}

export function MenuEditor({ menu }: { menu: CafeMenu }) {
  // id del producto que se edita, 'new' para uno nuevo
  const [editing, setEditing] = useState<string | null>(null)
  const close = () => setEditing(null)

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <SectionTitle section="menu" className="mr-auto">
          Menú
        </SectionTitle>
        <a href="/menu" target="_blank" rel="noopener" className="py-3 text-sm underline">
          Ver menú público
        </a>
        <a href="/cafe/qr" target="_blank" rel="noopener" className="py-3 text-sm underline">
          Imprimir QR
        </a>
        {menu.categories.length > 0 && (
          <button onClick={() => setEditing('new')} className={PRIMARY_BUTTON}>
            Nuevo producto
          </button>
        )}
      </div>

      <div className="mt-4 grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_280px] lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
        <div className="space-y-8">
          {editing === 'new' && (
            <ProductForm product={null} categories={menu.categories} onDone={close} />
          )}
          {menu.categories.length === 0 && (
            <p className="border border-dashed border-stone-300 p-8 text-center text-stone-600">
              Empieza creando una categoría. Después podrás agregar productos.
            </p>
          )}
          {menu.categories.map((category) => {
            const products = menu.products.filter((p) => p.category_id === category.id)
            return (
              <section key={category.id}>
                <CategoryRow category={category} />
                {products.length === 0 ? (
                  <p className="border border-dashed border-stone-300 p-4 text-sm text-stone-600">
                    Sin productos
                  </p>
                ) : (
                  <ul className="divide-y divide-stone-200 border border-stone-300 bg-white">
                    {products.map((product) =>
                      editing === product.id ? (
                        <li key={product.id}>
                          <ProductForm
                            product={product}
                            categories={menu.categories}
                            onDone={close}
                          />
                        </li>
                      ) : (
                        <ProductRow
                          key={product.id}
                          product={product}
                          onEdit={() => setEditing(product.id)}
                        />
                      )
                    )}
                  </ul>
                )}
              </section>
            )
          })}
        </div>

        <aside className="space-y-8">
          <NewCategory />
          <section>
            <h2 className="font-semibold">Extras</h2>
            <p className="text-sm text-stone-600">
              Se ofrecen en todos los productos que admiten extras.
            </p>
            <div className="mt-2 divide-y divide-stone-200 border border-stone-300 bg-white px-3">
              {menu.extras.map((extra) => (
                <ExtraForm key={extra.id} extra={extra} />
              ))}
              <ExtraForm extra={null} />
            </div>
          </section>
          <section>
            <h2 className="font-semibold">Descuentos y cortesías</h2>
            <p className="text-sm text-stone-600">Una cortesía es un descuento del 100%.</p>
            <div className="mt-2 divide-y divide-stone-200 border border-stone-300 bg-white px-3">
              {menu.discounts.map((discount) => (
                <DiscountForm key={discount.id} discount={discount} />
              ))}
              <DiscountForm discount={null} />
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}
