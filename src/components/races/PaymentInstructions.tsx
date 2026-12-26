'use client'

import { useState, useTransition } from 'react'
import { FIELD, PRIMARY_BUTTON } from '@/components/cafe/styles'
import { savePaymentInstructions } from '@/lib/races/admin-actions'

export function PaymentInstructions({ current }: { current: string }) {
  const [pending, startTransition] = useTransition()
  const [text, setText] = useState(current)
  const [error, setError] = useState<string | null>(null)

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        startTransition(async () => {
          try {
            const result = await savePaymentInstructions(text)
            setError(result.ok ? null : result.error)
          } catch {
            setError('No hay conexión. Intenta de nuevo.')
          }
        })
      }}
      className="mt-10 max-w-xl"
    >
      <label className="block text-lg font-bold">
        Datos para el pago
        <span className="block text-sm font-normal text-stone-600">
          Es lo que verán los corredores para transferir o depositar.
        </span>
        <textarea
          required
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={'Banco\nTipo y número de cuenta\nA nombre de'}
          className={`${FIELD} mt-2 font-normal`}
        />
      </label>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}
      <button
        disabled={pending || text.trim() === current}
        className={`${PRIMARY_BUTTON} mt-3`}
      >
        {pending ? 'Guardando...' : 'Guardar datos de pago'}
      </button>
    </form>
  )
}
