'use client'

import { useRouter } from 'next/navigation'
import { startTransition } from 'react'
import { PRIMARY_BUTTON, TITLE } from '@/components/cafe/styles'

export default function RacesError({ reset }: { error: Error; reset: () => void }) {
  const router = useRouter()

  return (
    <div className="py-16 text-center">
      <h1 className={TITLE}>No se pudo cargar esta pantalla</h1>
      <p className="mt-2 text-sm text-stone-600">Revisa la conexión e intenta de nuevo.</p>
      <button
        onClick={() =>
          startTransition(() => {
            router.refresh()
            reset()
          })
        }
        className={`${PRIMARY_BUTTON} mt-6`}
      >
        Reintentar
      </button>
    </div>
  )
}
