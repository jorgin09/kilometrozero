import type { CafeOrderItem } from '@/lib/cafe/types'

export function OrderItems({ items }: { items: CafeOrderItem[] }) {
  return (
    <ul className="space-y-1.5 text-sm">
      {items.map((item) => (
        <li key={item.id}>
          <span className="font-semibold">{item.quantity}×</span> {item.product_name}{' '}
          <span className="text-stone-600">{item.size_name}</span>
          {item.extras.length > 0 && (
            <span className="block pl-5 text-stone-600">
              + {item.extras.map((extra) => extra.name).join(', ')}
            </span>
          )}
          {item.notes && <span className="block pl-5 font-medium text-amber-800">{item.notes}</span>}
        </li>
      ))}
    </ul>
  )
}
