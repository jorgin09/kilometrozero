import Link from 'next/link'
import { InventoryTabs } from '@/components/cafe/InventoryTabs'
import { Purchases } from '@/components/cafe/Purchases'
import { today } from '@/lib/cafe/format'
import { getIngredients, getPurchases, getSuppliers } from '@/lib/cafe/inventory'

export default async function CafePurchasesPage() {
  const [suppliers, ingredients, { pending, recent }] = await Promise.all([
    getSuppliers(),
    getIngredients(),
    getPurchases(),
  ])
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
          today={today()}
        />
      )}
    </>
  )
}
