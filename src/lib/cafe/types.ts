export type CafeRole = 'owner' | 'barista'
export type OrderStatus = 'pending' | 'preparing' | 'delivered' | 'cancelled'
export type PaymentMethod = 'cash' | 'card' | 'transfer'

export interface CafeStaff {
  user_id: string
  name: string
  role: CafeRole
}

export interface CafeCategory {
  id: string
  name: string
  position: number
}

export interface CafeSize {
  id: string
  name: string
  price: number
  position: number
}

export interface CafeProduct {
  id: string
  category_id: string
  name: string
  available: boolean
  allows_extras: boolean
  sizes: CafeSize[]
}

export interface CafeExtra {
  id: string
  name: string
  price: number
  available: boolean
}

export interface CafeMenu {
  categories: CafeCategory[]
  products: CafeProduct[]
  extras: CafeExtra[]
}

export interface CafeOrderItem {
  id: string
  product_name: string
  size_name: string
  extras: { id: string; name: string; price: number }[]
  notes: string | null
  unit_price: number
  quantity: number
  position: number
}

export interface CafeOrder {
  id: string
  number: number
  status: OrderStatus
  payment_method: PaymentMethod
  total: number
  customer_name: string | null
  created_by_name: string
  created_at: string
  cancelled_by_name: string | null
  items: CafeOrderItem[]
}

export interface NewOrder {
  requestId: string
  paymentMethod: PaymentMethod
  customerName: string
  expectedTotal: number
  items: {
    size_id: string
    quantity: number
    extra_ids: string[]
    notes: string
  }[]
}

export interface ProductInput {
  id: string | null
  categoryId: string
  name: string
  available: boolean
  allowsExtras: boolean
  sizes: { id?: string; name: string; price: number }[]
}

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string }

export type MovementKind = 'expense' | 'withdrawal' | 'deposit'

export interface CafeMovement {
  id: string
  kind: MovementKind
  amount: number
  description: string
  created_by_name: string
  created_at: string
}

export interface CafeShift {
  id: string
  opening_cash: number
  opened_by_name: string
  opened_at: string
  closed_by_name: string | null
  closed_at: string | null
  expected_cash: number | null
  counted_cash: number | null
  note: string | null
  movements: CafeMovement[]
}

export interface CafeReport {
  orders: number
  total: number
  expenses: number
  by_day: { day: string; orders: number; total: number }[]
  by_hour: { hour: number; orders: number; total: number }[]
  products: { name: string; quantity: number; total: number }[]
}

export interface CafeStaffMember extends CafeStaff {
  active: boolean
  email: string
}
