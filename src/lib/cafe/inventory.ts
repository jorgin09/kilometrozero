import 'server-only'

import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import { LOSS_SELECT, requireOwner, requireStaff } from './dal'
import { addDays, today } from './format'
import { dueDate } from './purchases'
import type {
  CafeIngredient,
  CafeLoss,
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

export const getSuppliers = cache(async (): Promise<CafeSupplier[]> => {
  await requireOwner()
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('cafe_suppliers')
    .select('id, name, contact, phone, tax_id, payment_info, credit_days, note')
    .order('name')
  if (error) throw new Error(`No se pudieron cargar los proveedores: ${error.message}`)
  return data
})

const PURCHASE_SELECT = `
  id, number, supplier_id, supplier_name, purchased_on, document, payment, total,
  created_by_name, cancelled_at,
  items:cafe_purchase_items(id, ingredient_id, ingredient_name, unit, quantity, cost, position)
`

const byCredit = (suppliers: CafeSupplier[]) => new Map(suppliers.map((s) => [s.id, s.credit_days]))

function toPurchases(rows: unknown, credit: Map<string, number | null>): CafePurchase[] {
  return (rows as CafePurchase[]).map((p) => ({
    ...p,
    due_on:
      p.payment === 'pending' && !p.cancelled_at
        ? dueDate(p.purchased_on, credit.get(p.supplier_id ?? '') ?? null)
        : null,
    items: p.items.sort((a, b) => a.position - b.position),
  }))
}

// Todas las pendientes de pago, primero lo que vence antes, y las últimas 50 ya pagadas o anuladas
export async function getPurchases() {
  await requireOwner()
  const supabase = await createClient()
  const [suppliers, pending, recent] = await Promise.all([
    getSuppliers(),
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

  const credit = byCredit(suppliers)
  return {
    pending: toPurchases(pending.data, credit).sort((a, b) =>
      (a.due_on ?? '9999').localeCompare(b.due_on ?? '9999')
    ),
    recent: toPurchases(recent.data, credit).filter(
      (p) => p.payment !== 'pending' || p.cancelled_at
    ),
  }
}

// Compras de los últimos 12 meses, de la más reciente a la más antigua, para comparar precios
export async function getPurchaseHistory(): Promise<CafePurchase[]> {
  await requireOwner()
  const supabase = await createClient()
  const since = addDays(today(), -365)
  const rows: unknown[] = []
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase
      .from('cafe_purchases')
      .select(PURCHASE_SELECT)
      .gte('purchased_on', since)
      .order('purchased_on', { ascending: false })
      .order('number', { ascending: false })
      .range(offset, offset + 999)
    if (error) throw new Error(`No se pudieron cargar las compras: ${error.message}`)
    rows.push(...data)
    if (data.length < 1000) return toPurchases(rows, byCredit(await getSuppliers()))
  }
}

// El dueño ve las últimas 50 con su costo; el barista, las de hoy sin costos
export async function getLossBoard() {
  const staff = await requireStaff()
  const isOwner = staff.role === 'owner'
  const supabase = await createClient()
  const [board, recent] = await Promise.all([
    supabase.rpc('cafe_loss_board'),
    isOwner
      ? supabase
          .from('cafe_losses')
          .select(LOSS_SELECT)
          .order('created_at', { ascending: false })
          .limit(50)
      : null,
  ])
  const error = board.error ?? recent?.error
  if (error) throw new Error(`No se pudieron cargar las pérdidas: ${error.message}`)
  const { ingredients, losses } = board.data as {
    ingredients: Pick<CafeIngredient, 'id' | 'name' | 'unit'>[]
    losses: CafeLoss[]
  }
  return { isOwner, ingredients, losses: recent ? (recent.data as CafeLoss[]) : losses }
}
