'use client'

import { useState, useTransition } from 'react'
import { PRIMARY_BUTTON } from '@/components/cafe/styles'
import { formatDateTime, money } from '@/lib/cafe/format'
import { resetRunnerPassword, reviewRegistration } from '@/lib/races/admin-actions'
import { describeRegistration, REGISTRATION_LABELS } from '@/lib/races/format'
import type { RegistrationStatus, ReviewRegistration } from '@/lib/races/types'

const LINK_BUTTON = 'min-h-11 text-sm underline disabled:opacity-50'

// Primero lo que el dueño tiene que atender
const ORDER: RegistrationStatus[] = [
  'in_review',
  'awaiting_payment',
  'rejected',
  'confirmed',
  'cancelled',
]

export function RegistrationReview({ registrations }: { registrations: ReviewRegistration[] }) {
  // Los errores viven aquí y no en cada fila: si la inscripción cambia de
  // grupo al actualizarse, su fila se vuelve a crear y el aviso se perdería.
  const [errors, setErrors] = useState<Record<string, string | null>>({})

  return ORDER.map((status) => {
    const group = registrations.filter((r) => r.status === status)
    if (group.length === 0) return null
    return (
      <section key={status} className="mt-8">
        <h2 className="text-lg font-bold">
          {REGISTRATION_LABELS[status]} ({group.length})
        </h2>
        <ul className="mt-2 divide-y divide-stone-200 border border-stone-300 bg-white">
          {group.map((r) => (
            <RegistrationRow
              key={r.id}
              registration={r}
              error={errors[r.id] ?? null}
              setError={(error) => setErrors((all) => ({ ...all, [r.id]: error }))}
            />
          ))}
        </ul>
      </section>
    )
  })
}

function RegistrationRow({
  registration: r,
  error,
  setError,
}: {
  registration: ReviewRegistration
  error: string | null
  setError: (error: string | null) => void
}) {
  const [pending, startTransition] = useTransition()
  const [password, setPassword] = useState<string | null>(null)

  function review(status: 'confirmed' | 'rejected' | 'cancelled', note = '') {
    startTransition(async () => {
      try {
        const result = await reviewRegistration(r.id, status, note, r.receipt_path)
        setError(result.ok ? null : result.error)
      } catch {
        setError('No hay conexión. Intenta de nuevo.')
      }
    })
  }

  function confirmPayment() {
    const question = r.receipt_path
      ? `¿Confirmar el pago de ${money(r.total)} de ${r.runner_name}?`
      : `${r.runner_name} no ha enviado boleta. ¿Recibiste el pago de ${money(r.total)}?`
    if (confirm(question)) review('confirmed')
  }

  function newPassword() {
    if (!confirm(`¿Crear una contraseña nueva para ${r.email}? La actual dejará de servir.`)) return
    startTransition(async () => {
      try {
        const result = await resetRunnerPassword(r.id)
        setError(result.ok ? null : result.error)
        setPassword(result.ok ? result.data : null)
      } catch {
        setError('No hubo respuesta. Vuelve a crear la contraseña.')
      }
    })
  }

  return (
    <li className="p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6">
        <p className="min-w-0 break-words font-semibold">
          {r.bib !== null && <span className="mr-2">#{r.bib}</span>}
          {r.runner_name}
        </p>
        <p className="font-semibold">{money(r.total)}</p>
      </div>
      <p className="text-sm">{describeRegistration(r)}</p>
      <p className="break-all text-sm text-stone-600">
        {r.phone} · {r.email}
      </p>
      {r.address && <p className="break-words text-sm text-stone-600">Envío a: {r.address}</p>}
      <p className="text-sm text-stone-600">
        Inscripción: {formatDateTime(r.created_at)}
        {r.reviewed_at && ` · Revisó ${r.reviewed_by_name}, ${formatDateTime(r.reviewed_at)}`}
      </p>
      {r.review_note && <p className="break-words text-sm">Nota: {r.review_note}</p>}

      <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1">
        {r.receipt_url && (
          <a
            href={r.receipt_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center text-sm font-semibold underline"
          >
            Ver boleta
          </a>
        )}
        {r.receipt_path && !r.receipt_url && (
          <span className="text-sm text-red-700">No se encontró el archivo de la boleta</span>
        )}
        {r.status !== 'confirmed' && r.status !== 'cancelled' && (
          <button
            disabled={pending}
            onClick={confirmPayment}
            className={r.status === 'in_review' ? PRIMARY_BUTTON : LINK_BUTTON}
          >
            Confirmar pago
          </button>
        )}
        {r.status === 'in_review' && (
          <button
            disabled={pending}
            onClick={() => {
              const note = prompt('¿Por qué se rechaza? El corredor verá este motivo.')
              if (note !== null) review('rejected', note)
            }}
            className={LINK_BUTTON}
          >
            Rechazar boleta
          </button>
        )}
        <button disabled={pending} onClick={newPassword} className={LINK_BUTTON}>
          Nueva contraseña
        </button>
        {r.status !== 'cancelled' && (
          <button
            disabled={pending}
            onClick={() => {
              const note = prompt(
                `¿Anular la inscripción de ${r.runner_name}? No se puede deshacer. Puedes escribir el motivo:`
              )
              if (note !== null) review('cancelled', note)
            }}
            className={`${LINK_BUTTON} text-red-700`}
          >
            Anular
          </button>
        )}
      </div>
      {password && (
        <p role="status" className="mt-2 text-sm">
          Contraseña nueva: <strong className="select-all font-mono text-base">{password}</strong>{' '}
          Cópiala ahora: no se volverá a mostrar.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </li>
  )
}
