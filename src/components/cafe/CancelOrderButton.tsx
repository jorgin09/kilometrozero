'use client'

import { useTransition } from 'react'
import { setOrderStatus } from '@/lib/cafe/actions'
import { ActionButton } from './RowActions'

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
    <ActionButton icon="cancel" danger onClick={handleCancel} disabled={pending}>
      {pending ? 'Anulando...' : 'Anular'}
    </ActionButton>
  )
}
