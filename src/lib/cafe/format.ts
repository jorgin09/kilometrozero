import type {
  CafeDiscount,
  CafeOrder,
  LossReason,
  MovementKind,
  OrderStatus,
  PaymentMethod,
  StockUnit,
} from './types'

export const TIME_ZONE = 'America/Guatemala'

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: 'Efectivo',
  card: 'Tarjeta',
  transfer: 'Transferencia',
}

export const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pendiente',
  preparing: 'En preparación',
  delivered: 'Entregado',
  cancelled: 'Anulado',
}

// Nombre del tamaño cuando el producto tiene uno solo: no hace falta mostrarlo
export const SINGLE_SIZE = 'Único'

export function sizeNames(sizes: { name: string }[]) {
  return sizes
    .map((s) => s.name)
    .filter((name) => name !== SINGLE_SIZE)
    .join(' / ')
}

export function money(amount: number) {
  return `Q${amount.toFixed(2)}`
}

// Suma en centavos para no arrastrar errores de decimales
export function sumMoney(amounts: number[]) {
  return amounts.reduce((sum, n) => sum + Math.round(n * 100), 0) / 100
}

// Mismo cálculo que cafe_create_order en schema-cafe-descuentos.sql
export function discountAmount(discount: CafeDiscount, subtotal: number) {
  if (discount.kind === 'amount') return Math.min(discount.value, subtotal)
  return Math.round((Math.round(subtotal * 100) * discount.value) / 100) / 100
}

export function paymentLabel(order: Pick<CafeOrder, 'total' | 'payment_method'>) {
  return order.total === 0 ? 'Sin cobro' : PAYMENT_LABELS[order.payment_method]
}

export function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('es-GT', {
    timeZone: TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
  })
}

// Fecha de hoy en Guatemala, como AAAA-MM-DD
export function today() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

export function isValidDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
}

// Inicio y fin del día. Guatemala es UTC-6 todo el año (sin horario de verano).
export function dayRange(date: string) {
  const start = new Date(`${date}T00:00:00-06:00`)
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000)
  return { start: start.toISOString(), end: end.toISOString() }
}

export const MOVEMENT_LABELS: Record<MovementKind, string> = {
  expense: 'Gasto',
  withdrawal: 'Retiro',
  deposit: 'Ingreso',
}

// Mismo límite que cafe_report en schema-cafe-caja.sql
export const MAX_REPORT_DAYS = 93

export function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('es-GT', {
    timeZone: TIME_ZONE,
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

// Para fechas AAAA-MM-DD, sin hora
export function formatDay(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('es-GT', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
}

const DAY_MS = 24 * 60 * 60 * 1000

export function addDays(date: string, days: number) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10)
}

export function daysBetween(from: string, to: string) {
  return (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS
}

export function formatTicketDate(iso: string) {
  return new Date(iso).toLocaleString('es-GT', {
    timeZone: TIME_ZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatQuantity(quantity: number, unit: StockUnit) {
  const number = quantity.toLocaleString('en-US', { maximumFractionDigits: 3 })
  return unit === 'unidad' ? `${number} ${quantity === 1 ? 'unidad' : 'unidades'}` : `${number} ${unit}`
}

// Se compra en libras o galones, pero el inventario se lleva en gramos y mililitros
export const PACKAGES: Record<StockUnit, { label: string; factor: number }[]> = {
  g: [
    { label: 'kg', factor: 1000 },
    { label: 'lb', factor: 453.592 },
    { label: 'g', factor: 1 },
  ],
  ml: [
    { label: 'litros', factor: 1000 },
    { label: 'galones', factor: 3785.412 },
    { label: 'ml', factor: 1 },
  ],
  unidad: [{ label: 'unidades', factor: 1 }],
}

export const LOSS_REASONS: Record<LossReason, string> = {
  spilled: 'Se derramó o se cayó',
  badly_made: 'Mal preparado',
  returned: 'Lo devolvió el cliente',
  expired: 'Vencido o en mal estado',
  other: 'Otro',
}
