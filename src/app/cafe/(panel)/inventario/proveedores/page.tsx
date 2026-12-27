import { InventoryTabs } from '@/components/cafe/InventoryTabs'
import { Suppliers } from '@/components/cafe/Suppliers'
import { sumMoney } from '@/lib/cafe/format'
import { getPurchases, getSuppliers } from '@/lib/cafe/inventory'

export default async function CafeSuppliersPage() {
  const [suppliers, { pending }] = await Promise.all([getSuppliers(), getPurchases()])
  const debts: Record<string, number> = {}
  for (const { supplier_id: id, total } of pending) {
    if (id) debts[id] = sumMoney([debts[id] ?? 0, total])
  }

  return (
    <>
      <InventoryTabs current="/cafe/inventario/proveedores" />
      <Suppliers suppliers={suppliers} debts={debts} />
    </>
  )
}
