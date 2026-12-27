'use server'

import { refresh, revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getStaff } from './dal'
import type {
  ActionResult,
  CafeDiscount,
  CafeRole,
  MovementKind,
  NewOrder,
  OrderStatus,
  ProductInput,
} from './types'

type DbError = { code?: string; message: string }

// P0001 son los errores que escribimos en schema-cafe.sql, pensados para mostrarse
function fail(error: DbError, fallback: string): { ok: false; error: string } {
  if (error.code === 'P0001') return { ok: false, error: error.message }
  console.error(fallback, error)
  return { ok: false, error: fallback }
}

// Actualiza la pantalla y también el menú público
function menuChanged() {
  revalidatePath('/menu')
  refresh()
}

async function checkRole(role?: CafeRole): Promise<string | null> {
  const staff = await getStaff()
  if (!staff) return 'Tu sesión terminó. Vuelve a iniciar sesión.'
  if (role && staff.role !== role) return 'Solo el dueño puede hacer este cambio.'
  return null
}

function isPrice(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
}

export async function signIn(
  _state: { error: string } | null,
  formData: FormData
): Promise<{ error: string } | null> {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.signInWithPassword({
    email: String(formData.get('email') ?? '').trim(),
    password: String(formData.get('password') ?? ''),
  })

  if (error) {
    if (error.code === 'invalid_credentials' || error.code === 'validation_failed') {
      return { error: 'Correo o contraseña incorrectos.' }
    }
    console.error('Error al iniciar sesión:', error)
    return { error: 'No se pudo iniciar sesión. Intenta de nuevo.' }
  }

  const { data: staff, error: staffError } = await supabase
    .from('cafe_staff')
    .select('user_id')
    .eq('user_id', data.user.id)
    .eq('active', true)
    .maybeSingle()

  if (staffError || !staff) {
    await supabase.auth.signOut({ scope: 'local' })
    if (staffError) {
      console.error('Error al verificar el personal:', staffError)
      return { error: 'No se pudo verificar tu acceso al café.' }
    }
    return { error: 'Esta cuenta no tiene acceso al café.' }
  }

  redirect('/cafe')
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut({ scope: 'local' })
  redirect('/cafe/login')
}

export async function createOrder(order: NewOrder): Promise<ActionResult<number>> {
  const denied = await checkRole()
  if (denied) return { ok: false, error: denied }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('cafe_create_order', {
    p_request_id: order.requestId,
    p_payment_method: order.paymentMethod,
    p_customer_name: order.customerName,
    p_expected_total: order.expectedTotal,
    p_items: order.items,
    p_discount_id: order.discountId,
    p_discount_note: order.discountNote,
  })

  // También si falla: puede que el menú haya cambiado
  refresh()
  if (error) return fail(error, 'No se pudo registrar el pedido.')
  return { ok: true, data: data as number }
}

export async function setOrderStatus(id: string, status: OrderStatus): Promise<ActionResult> {
  const denied = await checkRole()
  if (denied) return { ok: false, error: denied }

  const supabase = await createClient()
  const { error } = await supabase.rpc('cafe_set_order_status', { p_id: id, p_status: status })

  refresh()
  if (error) return fail(error, 'No se pudo actualizar el pedido.')
  return { ok: true, data: undefined }
}

export async function saveProduct(input: ProductInput): Promise<ActionResult> {
  const denied = await checkRole('owner')
  if (denied) return { ok: false, error: denied }

  if (!input.name.trim()) return { ok: false, error: 'Escribe el nombre del producto.' }
  if (input.sizes.some((s) => !s.name.trim() || !isPrice(s.price))) {
    return { ok: false, error: 'Cada tamaño necesita un nombre y un precio válido.' }
  }

  const supabase = await createClient()
  const { error } = await supabase.rpc('cafe_save_product', {
    p_id: input.id,
    p_category_id: input.categoryId,
    p_name: input.name,
    p_available: input.available,
    p_allows_extras: input.allowsExtras,
    p_sizes: input.sizes,
  })

  if (error) return fail(error, 'No se pudo guardar el producto.')
  menuChanged()
  return { ok: true, data: undefined }
}

export async function saveCategory(id: string | null, name: string): Promise<ActionResult> {
  const denied = await checkRole('owner')
  if (denied) return { ok: false, error: denied }
  if (!name.trim()) return { ok: false, error: 'Escribe el nombre de la categoría.' }

  const supabase = await createClient()
  const values = { name: name.trim() }
  const { error } = id
    ? await supabase.from('cafe_categories').update(values).eq('id', id)
    : await supabase.from('cafe_categories').insert(values)

  if (error?.code === '23505') return { ok: false, error: 'Ya existe esa categoría.' }
  if (error) return fail(error, 'No se pudo guardar la categoría.')
  menuChanged()
  return { ok: true, data: undefined }
}

export async function saveExtra(
  id: string | null,
  extra: { name: string; price: number; available: boolean }
): Promise<ActionResult> {
  const denied = await checkRole('owner')
  if (denied) return { ok: false, error: denied }
  if (!extra.name.trim() || !isPrice(extra.price)) {
    return { ok: false, error: 'El extra necesita un nombre y un precio válido.' }
  }

  const supabase = await createClient()
  const values = {
    name: extra.name.trim(),
    price: extra.price,
    available: extra.available,
  }
  const { error } = id
    ? await supabase.from('cafe_extras').update(values).eq('id', id)
    : await supabase.from('cafe_extras').insert(values)

  if (error) return fail(error, 'No se pudo guardar el extra.')
  menuChanged()
  return { ok: true, data: undefined }
}

export async function saveDiscount(
  id: string | null,
  discount: Omit<CafeDiscount, 'id'>
): Promise<ActionResult> {
  const denied = await checkRole('owner')
  if (denied) return { ok: false, error: denied }

  const { kind, value } = discount
  const name = discount.name.trim()
  if (!name) return { ok: false, error: 'Escribe el nombre del descuento.' }
  if (!isPrice(value) || value === 0) {
    return { ok: false, error: 'El descuento debe ser mayor que cero.' }
  }
  if (kind === 'percent' && (value > 100 || !Number.isInteger(value))) {
    return { ok: false, error: 'El porcentaje debe ser un número entero de 1 a 100.' }
  }

  const supabase = await createClient()
  const values = {
    name,
    kind,
    value,
    owner_only: discount.owner_only,
    available: discount.available,
  }
  const { error } = id
    ? await supabase.from('cafe_discounts').update(values).eq('id', id)
    : await supabase.from('cafe_discounts').insert(values)

  if (error) return fail(error, 'No se pudo guardar el descuento.')
  refresh()
  return { ok: true, data: undefined }
}

const MENU_TABLES = {
  category: 'cafe_categories',
  product: 'cafe_products',
  extra: 'cafe_extras',
  discount: 'cafe_discounts',
} as const

export async function deleteMenuItem(
  kind: keyof typeof MENU_TABLES,
  id: string
): Promise<ActionResult> {
  const denied = await checkRole('owner')
  if (denied) return { ok: false, error: denied }
  if (!Object.hasOwn(MENU_TABLES, kind)) return { ok: false, error: 'Elemento inválido.' }

  const supabase = await createClient()
  const { error } = await supabase.from(MENU_TABLES[kind]).delete().eq('id', id)

  if (error?.code === '23503') {
    return { ok: false, error: 'La categoría tiene productos. Muévelos o elimínalos primero.' }
  }
  if (error) return fail(error, 'No se pudo eliminar.')
  menuChanged()
  return { ok: true, data: undefined }
}

async function runCashAction(
  name: string,
  args: Record<string, unknown>,
  fallback: string
): Promise<ActionResult> {
  const denied = await checkRole()
  if (denied) return { ok: false, error: denied }

  const supabase = await createClient()
  const { error } = await supabase.rpc(name, args)

  refresh()
  if (error) return fail(error, fallback)
  return { ok: true, data: undefined }
}

export async function openShift(openingCash: number): Promise<ActionResult> {
  return runCashAction(
    'cafe_open_shift',
    { p_opening_cash: openingCash },
    'No se pudo abrir la caja.'
  )
}

export async function addMovement(
  shiftId: string,
  movement: { kind: MovementKind; amount: number; description: string }
): Promise<ActionResult> {
  return runCashAction(
    'cafe_add_movement',
    {
      p_shift_id: shiftId,
      p_kind: movement.kind,
      p_amount: movement.amount,
      p_description: movement.description,
    },
    'No se pudo registrar el movimiento.'
  )
}

export async function closeShift(
  shiftId: string,
  closing: { countedCash: number; note: string }
): Promise<ActionResult> {
  return runCashAction(
    'cafe_close_shift',
    { p_shift_id: shiftId, p_counted_cash: closing.countedCash, p_note: closing.note },
    'No se pudo cerrar la caja.'
  )
}
