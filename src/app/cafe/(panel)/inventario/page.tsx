import { Inventory } from '@/components/cafe/Inventory'
import { InventoryTabs } from '@/components/cafe/InventoryTabs'
import { getIngredients, getStockMovements } from '@/lib/cafe/inventory'

export default async function CafeInventoryPage() {
  const [ingredients, movements] = await Promise.all([getIngredients(), getStockMovements()])
  return (
    <>
      <InventoryTabs current="/cafe/inventario" />
      <Inventory ingredients={ingredients} movements={movements} />
    </>
  )
}
