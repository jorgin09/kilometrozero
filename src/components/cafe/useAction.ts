import { useState, useTransition } from 'react'
import type { ActionResult } from '@/lib/cafe/types'

// Ejecuta una acción mostrando el estado de carga y el error, si lo hay
export function useAction() {
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function run(action: () => Promise<ActionResult>, onSuccess?: () => void) {
    startTransition(async () => {
      try {
        const result = await action()
        setError(result.ok ? null : result.error)
        if (result.ok) onSuccess?.()
      } catch {
        setError('No hay conexión. Intenta de nuevo.')
      }
    })
  }

  return { pending, error, run }
}
