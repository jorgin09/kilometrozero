'use client'

import Link from 'next/link'
import { useRef, useState, useTransition } from 'react'
import { PRIMARY_BUTTON } from '@/components/cafe/styles'
import { money } from '@/lib/cafe/format'
import { cancelRegistration, startReceiptUpload, submitReceipt } from '@/lib/races/actions'
import { describeRegistration, formatDates, REGISTRATION_LABELS } from '@/lib/races/format'
import type { ActionResult, MyRegistration } from '@/lib/races/types'
import { createClient } from '@/lib/supabase/client'

// Mismos límites que el bucket race-receipts en schema-carreras.sql
const MAX_RECEIPT_BYTES = 10 * 1024 * 1024
const RECEIPT_TYPES = 'image/jpeg,image/png,image/webp,application/pdf'

async function sendReceipt(registrationId: string, file: File): Promise<ActionResult> {
  if (file.size > MAX_RECEIPT_BYTES) {
    return { ok: false, error: 'El archivo pesa más de 10 MB. Sube uno más liviano.' }
  }
  const upload = await startReceiptUpload(registrationId, file.type)
  if (!upload.ok) return upload

  const { path, token } = upload.data
  const { error } = await createClient()
    .storage.from('race-receipts')
    .uploadToSignedUrl(path, token, file, { contentType: file.type })
  if (error) {
    console.error('Error al subir la boleta:', error)
    return { ok: false, error: 'No se pudo subir el archivo. Intenta de nuevo.' }
  }
  return submitReceipt(registrationId, path)
}

export function MyRegistrationCard({
  registration: r,
  instructions,
}: {
  registration: MyRegistration
  instructions: string
}) {
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const needsPayment = r.status === 'awaiting_payment' || r.status === 'rejected'

  function run(action: () => Promise<ActionResult>) {
    startTransition(async () => {
      try {
        const result = await action()
        setError(result.ok ? null : result.error)
      } catch {
        setError('No hay conexión. Intenta de nuevo.')
      }
    })
  }

  return (
    <li className={`border border-stone-300 bg-white p-5 ${r.status === 'cancelled' ? 'opacity-70' : ''}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6">
        <h2 className="min-w-0 break-words text-xl font-bold">
          <Link href={`/carreras/${r.event.slug}`} className="hover:underline">
            {r.event.name}
          </Link>
        </h2>
        <p className={`font-semibold ${r.status === 'rejected' ? 'text-red-700' : ''}`}>
          {REGISTRATION_LABELS[r.status]}
        </p>
      </div>
      <p className="text-stone-600">{formatDates(r.event)}</p>
      <p className="mt-2">
        {describeRegistration(r)} · <strong>{money(r.total)}</strong>
      </p>
      {r.address && <p className="break-words text-sm text-stone-600">Envío a: {r.address}</p>}

      {r.status === 'confirmed' && (
        <p className="mt-4 border-t border-stone-200 pt-4">
          Tu dorsal: <strong className="text-2xl">{r.bib}</strong>
          <span className="block text-stone-600">{r.runner_name}</span>
        </p>
      )}
      {r.review_note && r.status !== 'confirmed' && (
        <p className="mt-3 break-words text-red-700">Motivo: {r.review_note}</p>
      )}

      {needsPayment && (
        <div className="mt-4 border-t border-stone-200 pt-4">
          <h3 className="font-semibold">Transfiere o deposita {money(r.total)} a esta cuenta</h3>
          <p className="mt-1 whitespace-pre-line break-words">{instructions}</p>
        </div>
      )}
      {r.status === 'in_review' && (
        <p className="mt-4 border-t border-stone-200 pt-4 text-stone-600">
          Recibimos tu boleta. Cuando confirmemos el pago verás aquí tu número de dorsal.
        </p>
      )}

      {(needsPayment || r.status === 'in_review') && (
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
          <input
            ref={fileInput}
            type="file"
            accept={RECEIPT_TYPES}
            aria-label={`Boleta de ${r.event.name}`}
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = '' // permite volver a elegir el mismo archivo
              if (file) run(() => sendReceipt(r.id, file))
            }}
          />
          <button
            disabled={pending}
            onClick={() => fileInput.current?.click()}
            className={
              needsPayment ? PRIMARY_BUTTON : 'min-h-11 text-sm underline disabled:opacity-50'
            }
          >
            {pending ? 'Enviando...' : needsPayment ? 'Subir boleta' : 'Cambiar boleta'}
          </button>
          {needsPayment && (
            <button
              disabled={pending}
              onClick={() => {
                if (confirm('¿Anular tu inscripción? Si ya pagaste, mejor sube tu boleta.')) {
                  run(() => cancelRegistration(r.id))
                }
              }}
              className="min-h-11 text-sm underline disabled:opacity-50"
            >
              Anular inscripción
            </button>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </li>
  )
}
