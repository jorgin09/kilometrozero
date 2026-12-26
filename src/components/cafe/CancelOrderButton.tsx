'use client'

import { useTransition } from 'react'
import { setOrderStatus } from '@/lib/cafe/actions'

export function CancelOrderButton({ id, number }: { id: string; number: number }) {
  const [pending, startTransition] = useTransition()

  function handleCancel() {
    if (!confirm(`¿Anular el pedido #${number}? Dejará de contar en las ventas.`)) return
    startTransition(async () => {
      try {
        const result = await setOrderStatus(id, 'cancelled')
        if (!result.ok) alert(result.error)
      } catch {
        alert('No hay conexión. Intenta de nuevo.')
      }
    })
  }

  return (
    <button
      onClick={handleCancel}
      disabled={pending}
      className="min-h-11 text-sm text-red-700 underline disabled:opacity-50"
    >
      {pending ? 'Anulando...' : 'Anular'}
    </button>
  )
}
