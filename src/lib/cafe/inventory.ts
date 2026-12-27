import 'server-only'

import { createClient } from '@/lib/supabase/server'
import { requireOwner } from './dal'
import type {
  CafeIngredient,
  CafePurchase,
  CafeRecipeItem,
  CafeStockMovement,
  CafeSupplier,
} from './types'

export async function getIngredients(): Promise<CafeIngredient[]> {
  await requireOwner()
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('cafe_ingredients')
    .select('id, name, unit, stock, min_stock, cost')
    .order('name')
  if (error) throw new Error(`No se pudo cargar el inventario: ${error.message}`)
  return data as CafeIngredient[]
}

// Las ventas no se listan: serían la mayoría y taparían lo demás
export async function getStockMovements(): Promise<CafeStockMovement[]> {
  await requireOwner()
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('cafe_stock_movements')
    .select('id, ingredient_id, kind, quantity, note, created_by_name, created_at')
    .in('kind', ['purchase', 'waste', 'count'])
    .order('created_at', { ascending: false })
    .limit(20)
  if (error) throw new Error(`No se pudieron cargar los movimientos: ${error.message}`)
  return data as CafeStockMovement[]
}

export async function getRecipes(): Promise<CafeRecipeItem[]> {
  await requireOwner()
  const supabase = await createClient()
  const items: CafeRecipeItem[] = []
  // Supabase devuelve como máximo 1000 filas por consulta
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase
      .from('cafe_recipe_items')
      .select('size_id, extra_id, ingredient_id, quantity')
      .order('id')
      .range(offset, offset + 999)
    if (error) throw new Error(`No se pudieron cargar las recetas: ${error.message}`)
    items.push(...(data as CafeRecipeItem[]))
    if (data.length < 1000) return items
  }
}

export async function getSuppliers(): Promise<CafeSupplier[]> {
  await requireOwner()
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('cafe_suppliers')
    .select('id, name, phone, note')
    .order('name')
  if (error) throw new Error(`No se pudieron cargar los proveedores: ${error.message}`)
  return data
}

const PURCHASE_SELECT = `
  id, number, supplier_id, supplier_name, purchased_on, document, payment, total,
  created_by_name, cancelled_at,
  items:cafe_purchase_items(id, ingredient_name, unit, quantity, cost, position)
`

// Todas las pendientes de pago y las últimas 50 ya pagadas o anuladas
export async function getPurchases() {
  await requireOwner()
  const supabase = await createClient()
  const [pending, recent] = await Promise.all([
    supabase
      .from('cafe_purchases')
      .select(PURCHASE_SELECT)
      .eq('payment', 'pending')
      .is('cancelled_at', null)
      .order('purchased_on')
      .order('number'),
    supabase
      .from('cafe_purchases')
      .select(PURCHASE_SELECT)
      .order('number', { ascending: false })
      .limit(50),
  ])
  const error = pending.error ?? recent.error
  if (error) throw new Error(`No se pudieron cargar las compras: ${error.message}`)

  const sortItems = (rows: unknown) =>
    (rows as CafePurchase[]).map((p) => ({
      ...p,
      items: p.items.sort((a, b) => a.position - b.position),
    }))
  return {
    pending: sortItems(pending.data),
    recent: sortItems(recent.data).filter((p) => p.payment !== 'pending' || p.cancelled_at),
  }
}
