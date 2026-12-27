'use server'

import { refresh } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getStaff } from './dal'
import type { ActionResult, NewPurchase, StockAdjustment, StockUnit } from './types'

const OWNER_ONLY = { ok: false as const, error: 'Solo el dueño puede cambiar el inventario.' }

const isOwner = async () => (await getStaff())?.role === 'owner'

function finish(
  error: { code?: string; message: string } | null,
  fallback: string,
  messages: Record<string, string> = {}
): ActionResult {
  if (!error) {
    refresh()
    return { ok: true, data: undefined }
  }
  // P0001 son los errores que escribimos en schema-cafe-inventario.sql
  if (error.code === 'P0001') return { ok: false, error: error.message }
  if (error.code && messages[error.code]) return { ok: false, error: messages[error.code] }
  console.error(fallback, error)
  return { ok: false, error: fallback }
}

export async function saveIngredient(
  id: string | null,
  input: { name: string; unit: StockUnit; min_stock: number }
): Promise<ActionResult> {
  if (!(await isOwner())) return OWNER_ONLY
  const name = input.name.trim()
  if (!name) return { ok: false, error: 'Escribe el nombre del ingrediente.' }
  if (!Number.isFinite(input.min_stock) || input.min_stock < 0) {
    return { ok: false, error: 'El mínimo no es válido.' }
  }
  const supabase = await createClient()
  const values = { name, unit: input.unit, min_stock: input.min_stock }
  const { error } = id
    ? await supabase.from('cafe_ingredients').update(values).eq('id', id)
    : await supabase.from('cafe_ingredients').insert(values)
  return finish(error, 'No se pudo guardar el ingrediente.', {
    '23505': 'Ya existe un ingrediente con ese nombre.',
  })
}

export async function deleteIngredient(id: string): Promise<ActionResult> {
  if (!(await isOwner())) return OWNER_ONLY
  const supabase = await createClient()
  const { error } = await supabase.from('cafe_ingredients').delete().eq('id', id)
  return finish(error, 'No se pudo eliminar el ingrediente.', {
    '23503': 'Se usa en una receta. Quítalo de ahí primero.',
  })
}

export async function moveStock(
  id: string,
  input: { kind: StockAdjustment; quantity: number; note: string }
): Promise<ActionResult> {
  if (!(await isOwner())) return OWNER_ONLY
  const supabase = await createClient()
  const { error } = await supabase.rpc('cafe_move_stock', {
    p_ingredient_id: id,
    p_kind: input.kind,
    p_quantity: input.quantity,
    p_total_cost: null, // las compras se registran con savePurchase
    p_note: input.note,
  })
  return finish(error, 'No se pudo registrar el movimiento.')
}

export async function saveRecipe(
  target: { sizeId: string } | { extraId: string },
  items: { ingredient_id: string; quantity: number }[]
): Promise<ActionResult> {
  if (!(await isOwner())) return OWNER_ONLY
  const supabase = await createClient()
  const { error } = await supabase.rpc('cafe_save_recipe', {
    p_size_id: 'sizeId' in target ? target.sizeId : null,
    p_extra_id: 'extraId' in target ? target.extraId : null,
    p_items: items,
  })
  return finish(error, 'No se pudo guardar la receta.')
}

export async function saveSupplier(
  id: string | null,
  input: { name: string; phone: string; note: string }
): Promise<ActionResult> {
  if (!(await isOwner())) return OWNER_ONLY
  const name = input.name.trim()
  if (!name) return { ok: false, error: 'Escribe el nombre del proveedor.' }
  const supabase = await createClient()
  const values = { name, phone: input.phone.trim() || null, note: input.note.trim() || null }
  const { error } = id
    ? await supabase.from('cafe_suppliers').update(values).eq('id', id)
    : await supabase.from('cafe_suppliers').insert(values)
  return finish(error, 'No se pudo guardar el proveedor.', {
    '23505': 'Ya existe un proveedor con ese nombre.',
  })
}

export async function deleteSupplier(id: string): Promise<ActionResult> {
  if (!(await isOwner())) return OWNER_ONLY
  const supabase = await createClient()
  const { error } = await supabase.from('cafe_suppliers').delete().eq('id', id)
  return finish(error, 'No se pudo eliminar el proveedor.', {
    '23503': 'Tiene compras registradas, así que no se puede eliminar.',
  })
}

export async function savePurchase(purchase: NewPurchase): Promise<ActionResult> {
  if (!(await isOwner())) return OWNER_ONLY
  const supabase = await createClient()
  const { error } = await supabase.rpc('cafe_save_purchase', {
    p_request_id: purchase.requestId,
    p_supplier_id: purchase.supplierId,
    p_purchased_on: purchase.purchasedOn,
    p_document: purchase.document,
    p_payment: purchase.payment,
    p_items: purchase.items,
  })
  return finish(error, 'No se pudo registrar la compra.')
}

export async function payPurchase(id: string, payment: 'register' | 'other'): Promise<ActionResult> {
  if (!(await isOwner())) return OWNER_ONLY
  const supabase = await createClient()
  const { error } = await supabase.rpc('cafe_pay_purchase', { p_id: id, p_payment: payment })
  return finish(error, 'No se pudo registrar el pago.')
}

export async function cancelPurchase(id: string): Promise<ActionResult> {
  if (!(await isOwner())) return OWNER_ONLY
  const supabase = await createClient()
  const { error } = await supabase.rpc('cafe_cancel_purchase', { p_id: id })
  return finish(error, 'No se pudo anular la compra.')
}
