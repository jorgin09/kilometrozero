import Link from 'next/link'
import { Inventory } from '@/components/cafe/Inventory'
import { InventoryTabs } from '@/components/cafe/InventoryTabs'
import { addDays, today } from '@/lib/cafe/format'
import { getIngredients, getPurchases, getStockMovements } from '@/lib/cafe/inventory'
import { DUE_SOON_DAYS } from '@/lib/cafe/purchases'

export default async function CafeInventoryPage() {
  const [ingredients, movements, { pending }] = await Promise.all([
    getIngredients(),
    getStockMovements(),
    getPurchases(),
  ])
  const soon = addDays(today(), DUE_SOON_DAYS)
  const due = pending.filter((p) => p.due_on && p.due_on <= soon).length
  return (
    <>
      <InventoryTabs current="/cafe/inventario" />
      {due > 0 && (
        <p className="mt-4 border-l-4 border-red-700 bg-white p-3">
          {due === 1 ? 'Hay 1 compra vencida o por vencer. ' : `Hay ${due} compras vencidas o por vencer. `}
          <Link href="/cafe/inventario/compras" className="font-semibold underline">
            Ver pagos
          </Link>
        </p>
      )}
      <Inventory ingredients={ingredients} movements={movements} />
    </>
  )
}
