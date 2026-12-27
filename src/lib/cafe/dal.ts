import 'server-only'

import { cache } from 'react'
import { redirect } from 'next/navigation'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { dayRange, today } from './format'
import type {
  CafeLoss,
  CafeMenu,
  CafeMovement,
  CafeOrder,
  CafeReport,
  CafeShift,
  CafeStaff,
  CafeStaffMember,
} from './types'

const ORDER_SELECT = `
  id, number, status, payment_method, total, customer_name,
  discount_name, discount_note, discount_amount,
  created_by_name, created_at, cancelled_by_name,
  items:cafe_order_items(
    id, product_name, size_name, extras, notes, unit_price, quantity, position
  )
`

// Supabase devuelve como máximo 1000 filas por consulta
const PAGE_SIZE = 1000

// Personal activo de la sesión actual, o null
export const getStaff = cache(async (): Promise<CafeStaff | null> => {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  const { data, error } = await supabase
    .from('cafe_staff')
    .select('user_id, name, role')
    .eq('user_id', user.id)
    .eq('active', true)
    .maybeSingle()

  if (error) throw new Error(`No se pudo verificar el acceso: ${error.message}`)
  return data as CafeStaff | null
})

export async function requireStaff() {
  const staff = await getStaff()
  if (!staff) redirect('/cafe/login')
  return staff
}

export async function requireOwner() {
  const staff = await requireStaff()
  if (staff.role !== 'owner') redirect('/cafe')
  return staff
}

export async function getMenu(): Promise<CafeMenu> {
  await requireStaff()
  const supabase = await createClient()

  const [categories, products, extras, discounts] = await Promise.all([
    supabase.from('cafe_categories').select('id, name, position').order('position').order('name'),
    supabase
      .from('cafe_products')
      .select(
        'id, category_id, name, available, allows_extras, sizes:cafe_product_sizes(id, name, price, position)'
      )
      .order('created_at') // en el orden en que se agregaron, como en el menú impreso
      .order('name'),
    supabase.from('cafe_extras').select('id, name, price, available').order('name'),
    supabase
      .from('cafe_discounts')
      .select('id, name, kind, value, owner_only, available')
      .order('name'),
  ])

  const error = categories.error ?? products.error ?? extras.error ?? discounts.error
  if (error) throw new Error(`No se pudo cargar el menú: ${error.message}`)

  return {
    categories: categories.data!,
    products: products.data!.map((product) => ({
      ...product,
      sizes: product.sizes.sort((a, b) => a.position - b.position),
    })),
    extras: extras.data!,
    discounts: discounts.data!,
  }
}

function sortItems(orders: unknown[]) {
  return (orders as CafeOrder[]).map((order) => ({
    ...order,
    items: order.items.sort((a, b) => a.position - b.position),
  }))
}

// Pedidos abiertos (de cualquier día) y los últimos entregados hoy
export async function getBoard() {
  await requireStaff()
  const supabase = await createClient()
  const { start } = dayRange(today())

  const [open, delivered] = await Promise.all([
    supabase
      .from('cafe_orders')
      .select(ORDER_SELECT)
      .in('status', ['pending', 'preparing'])
      .order('number'),
    supabase
      .from('cafe_orders')
      .select(ORDER_SELECT)
      .eq('status', 'delivered')
      .gte('created_at', start)
      .order('number', { ascending: false })
      .limit(20),
  ])

  const error = open.error ?? delivered.error
  if (error) throw new Error(`No se pudieron cargar los pedidos: ${error.message}`)

  return { open: sortItems(open.data!), delivered: sortItems(delivered.data!) }
}

// Ventas entre dos fechas, ambas incluidas
export async function getSales(from: string, to = from): Promise<CafeOrder[]> {
  await requireOwner()
  const supabase = await createClient()
  const { start } = dayRange(from)
  const { end } = dayRange(to)
  const orders: CafeOrder[] = []

  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('cafe_orders')
      .select(ORDER_SELECT)
      .gte('created_at', start)
      .lt('created_at', end)
      .order('number', { ascending: false })
      .range(offset, offset + PAGE_SIZE - 1)

    if (error) throw new Error(`No se pudieron cargar las ventas: ${error.message}`)
    orders.push(...sortItems(data))
    if (data.length < PAGE_SIZE) return orders
  }
}

const SHIFT_SELECT = `
  id, opening_cash, opened_by_name, opened_at, closed_by_name, closed_at,
  expected_cash, counted_cash, note,
  movements:cafe_cash_movements(
    id, kind, amount, description, created_by_name, created_at
  )
`

export async function isRegisterOpen(): Promise<boolean> {
  await requireStaff()
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('cafe_shifts')
    .select('id')
    .is('closed_at', null)
    .maybeSingle()

  if (error) throw new Error(`No se pudo consultar la caja: ${error.message}`)
  return data !== null
}

// Caja abierta y últimos cierres (el barista solo recibe los de hoy)
export async function getCashRegister() {
  await requireStaff()
  const supabase = await createClient()

  const [open, closed, cash] = await Promise.all([
    supabase.from('cafe_shifts').select(SHIFT_SELECT).is('closed_at', null).maybeSingle(),
    supabase
      .from('cafe_shifts')
      .select(SHIFT_SELECT)
      .not('closed_at', 'is', null)
      .order('closed_at', { ascending: false })
      .limit(30),
    supabase.rpc('cafe_open_shift_cash'),
  ])

  const error = open.error ?? closed.error ?? cash.error
  if (error) throw new Error(`No se pudo cargar la caja: ${error.message}`)

  const sortMovements = (shift: CafeShift): CafeShift => ({
    ...shift,
    movements: shift.movements.sort((a, b) => b.created_at.localeCompare(a.created_at)),
  })

  return {
    open: open.data ? sortMovements(open.data as CafeShift) : null,
    closed: (closed.data as CafeShift[]).map(sortMovements),
    expectedCash: cash.data === null ? null : Number(cash.data),
  }
}

// Todas las filas entre dos fechas, ambas incluidas, de la más antigua a la más reciente
async function readAll(table: string, select: string, dateColumn: string, from: string, to: string) {
  const supabase = await createClient()
  const { start } = dayRange(from)
  const { end } = dayRange(to)
  const rows: unknown[] = []
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await supabase
      .from(table)
      .select(select)
      .gte(dateColumn, start)
      .lt(dateColumn, end)
      .order(dateColumn)
      .order('id')
      .range(offset, offset + PAGE_SIZE - 1)
    if (error) throw new Error(`No se pudieron cargar los datos: ${error.message}`)
    rows.push(...data)
    if (data.length < PAGE_SIZE) return rows
  }
}

export const LOSS_SELECT =
  'id, item_name, unit, quantity, reason, note, cost, created_by_name, created_at, cancelled_by_name, cancelled_at'

export async function getLosses(from: string, to: string): Promise<CafeLoss[]> {
  await requireOwner()
  return (await readAll('cafe_losses', LOSS_SELECT, 'created_at', from, to)) as CafeLoss[]
}

// Todo lo que lleva el archivo de Excel para el contador
export async function getAccounting(from: string, to: string) {
  await requireOwner()
  const [orders, losses, shifts, movements] = await Promise.all([
    getSales(from, to),
    getLosses(from, to),
    readAll('cafe_shifts', SHIFT_SELECT, 'closed_at', from, to),
    readAll(
      'cafe_cash_movements',
      'id, kind, amount, description, created_by_name, created_at',
      'created_at',
      from,
      to
    ),
  ])
  return {
    orders: orders.reverse(), // del más antiguo al más reciente
    losses,
    shifts: shifts as CafeShift[],
    movements: movements as CafeMovement[],
  }
}

export async function getReport(from: string, to: string): Promise<CafeReport> {
  await requireOwner()
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('cafe_report', { p_from: from, p_to: to })
  if (error) throw new Error(`No se pudo cargar el reporte: ${error.message}`)
  return data as CafeReport
}

export async function getTicket(number: number): Promise<CafeOrder | null> {
  await requireStaff()
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('cafe_orders')
    .select(ORDER_SELECT)
    .eq('number', number)
    .maybeSingle()

  if (error) throw new Error(`No se pudo cargar el ticket: ${error.message}`)
  return data ? sortItems([data])[0] : null
}

export async function getStaffList(): Promise<CafeStaffMember[]> {
  await requireOwner()
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('cafe_staff')
    .select('user_id, name, role, active')
    .order('name')
  if (error) throw new Error(`No se pudo cargar el personal: ${error.message}`)

  // El correo vive en Supabase Auth, que solo se consulta con la clave de servicio
  const admin = createAdminClient()
  return Promise.all(
    (data as Omit<CafeStaffMember, 'email'>[]).map(async (member) => {
      const { data: account } = await admin.auth.admin.getUserById(member.user_id)
      return { ...member, email: account.user?.email ?? 'Correo no disponible' }
    })
  )
}
