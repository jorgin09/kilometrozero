import { InventoryTabs } from '@/components/cafe/InventoryTabs'
import { Suppliers } from '@/components/cafe/Suppliers'
import { sumMoney, today } from '@/lib/cafe/format'
import { getPurchaseHistory, getPurchases, getSuppliers } from '@/lib/cafe/inventory'
import { comparePrices, describeDue, formatPrice, getPrices } from '@/lib/cafe/purchases'

export default async function CafeSuppliersPage() {
  const [suppliers, { pending }, history] = await Promise.all([
    getSuppliers(),
    getPurchases(),
    getPurchaseHistory(),
  ])
  const now = today()
  const prices = getPrices(history)
  const ingredients = [...new Map(prices.map((p) => [p.ingredient_id, p.ingredient_name]))]
    .map(([id, name]) => ({ id, name, options: comparePrices(prices, id) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
  const compared = ingredients.filter((i) => i.options.length > 1)

  return (
    <>
      <InventoryTabs current="/cafe/inventario/proveedores" />
      <Suppliers
        suppliers={suppliers.map((s) => {
          // Vienen ordenadas: la primera es la que vence antes
          const debts = pending.filter((p) => p.supplier_id === s.id)
          return {
            ...s,
            debt: sumMoney(debts.map((p) => p.total)),
            due: debts[0]?.due_on ? describeDue(debts[0].due_on, now) : null,
            sells: ingredients
              .filter((i) => i.options.some((o) => o.supplier_id === s.id))
              .map((i) => i.name),
          }
        })}
      />
      {compared.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg font-bold">Dónde comprar más barato</h2>
          <p className="text-sm text-stone-600">
            Último precio de cada proveedor en los últimos 12 meses.
          </p>
          <ul className="mt-2 divide-y divide-stone-200 border border-stone-300 bg-white">
            {compared.map((i) => (
              <li key={i.id} className="flex flex-wrap gap-x-6 gap-y-1 p-4">
                <p className="min-w-40 flex-1 break-words font-semibold">{i.name}</p>
                <ul className="min-w-60 flex-[2] text-sm">
                  {i.options.map((o) => (
                    <li key={o.key} className="flex justify-between gap-4">
                      <span className="min-w-0 break-words">{o.supplier_name}</span>
                      <span
                        className={`whitespace-nowrap tabular-nums ${
                          o.price === i.options[0].price ? 'font-bold text-moss-dark' : ''
                        }`}
                      >
                        {formatPrice(o.price, o.unit)}
                      </span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
