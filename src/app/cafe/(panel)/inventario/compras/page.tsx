import Link from 'next/link'
import { InventoryTabs } from '@/components/cafe/InventoryTabs'
import { Purchases } from '@/components/cafe/Purchases'
import { today } from '@/lib/cafe/format'
import {
  getIngredients,
  getPurchaseHistory,
  getPurchases,
  getSuppliers,
} from '@/lib/cafe/inventory'
import { getPrices } from '@/lib/cafe/purchases'

export default async function CafePurchasesPage({
  searchParams,
}: {
  searchParams: Promise<{ proveedor?: string | string[]; ingrediente?: string | string[] }>
}) {
  const [suppliers, ingredients, { pending, recent }, history, params] = await Promise.all([
    getSuppliers(),
    getIngredients(),
    getPurchases(),
    getPurchaseHistory(),
    searchParams,
  ])
  const prices = getPrices(history)
  const ingredient = ingredients.find((i) => i.id === params.ingrediente)?.id ?? null
  // Sin proveedor elegido, se propone el último que vendió ese ingrediente
  const supplier =
    params.proveedor ?? prices.find((p) => p.ingredient_id === ingredient)?.supplier_id
  const missing =
    ingredients.length === 0
      ? { href: '/cafe/inventario', text: 'Primero agrega tus ingredientes' }
      : suppliers.length === 0
        ? { href: '/cafe/inventario/proveedores', text: 'Primero agrega un proveedor' }
        : null

  return (
    <>
      <InventoryTabs current="/cafe/inventario/compras" />
      {missing ? (
        <p className="mt-6 border border-dashed border-stone-300 p-8 text-center">
          <Link href={missing.href} className="font-semibold underline">
            {missing.text}
          </Link>
        </p>
      ) : (
        <Purchases
          suppliers={suppliers}
          ingredients={ingredients}
          pending={pending}
          recent={recent}
          prices={prices}
          today={today()}
          initialSupplier={suppliers.find((s) => s.id === supplier)?.id ?? null}
          initialIngredient={ingredient}
        />
      )}
    </>
  )
}
