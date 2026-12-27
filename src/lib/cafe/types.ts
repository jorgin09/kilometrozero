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

// owner_only: el barista no lo ve ni lo puede aplicar
export interface CafeDiscount {
  id: string
  name: string
  kind: 'percent' | 'amount'
  value: number
  owner_only: boolean
  available: boolean
}

export interface CafeMenu {
  categories: CafeCategory[]
  products: CafeProduct[]
  extras: CafeExtra[]
  discounts: CafeDiscount[]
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
  total: number // ya con el descuento restado
  discount_name: string | null
  discount_note: string | null
  discount_amount: number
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
  discountId: string | null
  discountNote: string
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
  discounts: { name: string; orders: number; total: number }[]
  by_day: { day: string; orders: number; total: number }[]
  by_hour: { hour: number; orders: number; total: number }[]
  products: { name: string; quantity: number; total: number }[]
}

export interface CafeStaffMember extends CafeStaff {
  active: boolean
  email: string
}

export type StockUnit = 'g' | 'ml' | 'unidad'
export type StockMovementKind = 'purchase' | 'waste' | 'count'

export interface CafeIngredient {
  id: string
  name: string
  unit: StockUnit
  stock: number
  min_stock: number
  cost: number // por unidad
}

// Pertenece a un tamaño o a un extra, nunca a los dos
export interface CafeRecipeItem {
  size_id: string | null
  extra_id: string | null
  ingredient_id: string
  quantity: number
}

export interface CafeStockMovement {
  id: string
  ingredient_id: string
  kind: StockMovementKind
  quantity: number
  note: string | null
  created_by_name: string
  created_at: string
}

export interface CafeSupplier {
  id: string
  name: string
  contact: string | null
  phone: string | null
  tax_id: string | null
  payment_info: string | null
  credit_days: number | null
  note: string | null
}

// register: efectivo de la caja. other: banco u otro. pending: por pagar.
export type PurchasePayment = 'register' | 'other' | 'pending'

export interface CafePurchase {
  id: string
  number: number
  supplier_id: string | null
  supplier_name: string
  purchased_on: string
  document: string | null
  payment: PurchasePayment
  total: number
  created_by_name: string
  cancelled_at: string | null
  due_on: string | null // solo si está por pagar y el proveedor da crédito
  items: {
    id: string
    ingredient_id: string | null
    ingredient_name: string
    unit: StockUnit
    quantity: number
    cost: number
    position: number
  }[]
}

export interface NewPurchase {
  requestId: string
  supplierId: string
  purchasedOn: string
  document: string
  payment: PurchasePayment
  items: { ingredient_id: string; quantity: number; cost: number }[]
}

export type LossReason = 'expired' | 'spilled' | 'badly_made' | 'returned' | 'other'

export interface CafeLoss {
  id: string
  item_name: string
  unit: StockUnit
  quantity: number
  reason: LossReason
  note: string | null
  cost?: number | null // solo lo recibe el dueño; null si no se sabe
  created_by_name: string
  created_at: string
  cancelled_by_name: string | null
  cancelled_at: string | null
}

export interface NewLoss {
  requestId: string
  sizeId: string | null
  ingredientId: string | null
  quantity: number
  reason: LossReason
  note: string
}
