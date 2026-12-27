import { addDays, daysBetween, formatDay, money } from './format'
import type { CafePurchase, CafeSupplier, StockUnit } from './types'

// Lo que se pagó por un ingrediente en una compra
export interface PriceEntry {
  key: string
  ingredient_id: string
  ingredient_name: string
  unit: StockUnit
  supplier_id: string
  supplier_name: string
  date: string
  quantity: number
  price: number // por kg, litro o unidad, redondeado a centavos
}

const PRICE_UNIT: Record<StockUnit, string> = { g: ' por kg', ml: ' por litro', unidad: ' c/u' }

// Por gramo o mililitro saldrían fracciones de centavo
export function unitPrice(cost: number, unit: StockUnit) {
  return Math.round(cost * (unit === 'unidad' ? 1 : 1000) * 100) / 100
}

export function formatPrice(price: number, unit: StockUnit) {
  return `${money(price)}${PRICE_UNIT[unit]}`
}

// De la compra más reciente a la más antigua. Ignora lo anulado y lo que fue regalado.
export function getPrices(purchases: CafePurchase[]): PriceEntry[] {
  const entries = purchases
    .filter((p) => !p.cancelled_at)
    .sort((a, b) => b.purchased_on.localeCompare(a.purchased_on) || b.number - a.number)
    .flatMap((p) =>
      p.items.flatMap((i) =>
        i.ingredient_id && p.supplier_id && i.cost > 0
          ? {
              key: i.id,
              ingredient_id: i.ingredient_id,
              ingredient_name: i.ingredient_name,
              unit: i.unit,
              supplier_id: p.supplier_id,
              supplier_name: p.supplier_name,
              date: p.purchased_on,
              quantity: i.quantity,
              price: unitPrice(i.cost / i.quantity, i.unit),
            }
          : []
      )
    )
  // Si el ingrediente cambió de medida, los precios de antes no se pueden comparar
  const units = new Map<string, StockUnit>()
  return entries.filter((e) => {
    if (!units.has(e.ingredient_id)) units.set(e.ingredient_id, e.unit)
    return units.get(e.ingredient_id) === e.unit
  })
}

// Último precio de cada proveedor para un ingrediente, del más barato al más caro
export function comparePrices(prices: PriceEntry[], ingredientId: string): PriceEntry[] {
  const latest = new Map<string, PriceEntry>()
  for (const entry of prices) {
    if (entry.ingredient_id === ingredientId && !latest.has(entry.supplier_id)) {
      latest.set(entry.supplier_id, entry)
    }
  }
  return [...latest.values()].sort((a, b) => a.price - b.price)
}

export function dueDate(purchasedOn: string, creditDays: number | null) {
  return creditDays === null ? null : addDays(purchasedOn, creditDays)
}

export const DUE_SOON_DAYS = 3

export function describeDue(due: string, today: string) {
  const days = daysBetween(today, due)
  if (days < -1) return `Venció hace ${-days} días`
  if (days === -1) return 'Venció ayer'
  if (days === 0) return 'Vence hoy'
  if (days === 1) return 'Vence mañana'
  return `Vence el ${formatDay(due)}`
}

// 9500 ml se pide como "9.5 litros"
export function orderQuantity(quantity: number, unit: StockUnit) {
  const [value, label] =
    unit === 'unidad'
      ? [quantity, quantity === 1 ? 'unidad' : 'unidades']
      : quantity >= 1000
        ? [quantity / 1000, unit === 'g' ? 'kg' : quantity === 1000 ? 'litro' : 'litros']
        : [quantity, unit]
  return `${value.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${label}`
}

// Sin un número que se reconozca, WhatsApp deja elegir el contacto
export function whatsappLink(phone: string | null, message: string) {
  const digits = (phone ?? '').replace(/\D/g, '')
  const number = digits.length === 8 ? `502${digits}` : digits.length >= 10 ? digits : ''
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`
}

export function orderMessage(
  supplier: Pick<CafeSupplier, 'name' | 'contact'>,
  lines: { name: string; quantity: string }[]
) {
  return [
    `Hola, ${supplier.contact || supplier.name}. Le escribimos de Café KM0, en Quetzaltenango.`,
    'Queremos hacer este pedido:',
    ...lines.map((l) => `• ${l.name}: ${l.quantity.trim()}`),
    '¿Nos confirma el precio y la fecha de entrega? Gracias.',
  ].join('\n')
}
