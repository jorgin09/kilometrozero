'use client'

import { useState, useTransition } from 'react'
import { FIELD, PRIMARY_BUTTON } from '@/components/cafe/styles'
import { money, sumMoney } from '@/lib/cafe/format'
import { register } from '@/lib/races/actions'
import { formatDistance } from '@/lib/races/format'
import type { Delivery, Modality, RaceEvent } from '@/lib/races/types'

const OPTION =
  'flex min-h-12 cursor-pointer items-center gap-3 border border-stone-300 px-3 py-2 has-checked:border-ink has-checked:bg-paper'

export function RegistrationForm({
  event,
  defaultName,
}: {
  event: RaceEvent
  defaultName: string
}) {
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [modality, setModality] = useState<Modality>(
    event.digital_price !== null ? 'digital' : 'kit'
  )
  const [delivery, setDelivery] = useState<Delivery>('pickup')

  const isKit = modality === 'kit'
  const ships = isKit && delivery === 'shipping'
  const total = sumMoney([
    (isKit ? event.kit_price : event.digital_price) ?? 0,
    ships ? (event.shipping_price ?? 0) : 0,
  ])

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const text = (name: string) => String(data.get(name) ?? '')
    startTransition(async () => {
      try {
        const result = await register({
          eventId: event.id,
          runnerName: text('name'),
          phone: text('phone'),
          distanceKm: event.kind === 'single' ? Number(text('distance')) : null,
          modality,
          kitSize: isKit && event.kit_sizes.length > 0 ? text('size') : null,
          delivery: isKit ? delivery : null,
          address: ships ? text('address') : '',
          expectedTotal: total,
        })
        // Si todo sale bien, la acción redirige y no devuelve nada
        if (result && !result.ok) setError(result.error)
      } catch (error) {
        // La redirección también llega aquí como excepción: la maneja Next
        if (error instanceof Error && 'digest' in error) throw error
        setError('No hubo respuesta. Revisa en Mis carreras si quedó tu inscripción.')
      }
    })
  }

  return (
    <form onSubmit={submit} className="mt-4 space-y-4">
      <label className="block text-sm font-medium">
        Nombre para el dorsal
        <input
          name="name"
          required
          maxLength={80}
          autoComplete="name"
          defaultValue={defaultName}
          className={`${FIELD} mt-1`}
        />
      </label>
      <label className="block text-sm font-medium">
        Teléfono
        <input
          name="phone"
          type="tel"
          required
          minLength={8}
          maxLength={30}
          autoComplete="tel"
          className={`${FIELD} mt-1`}
        />
      </label>

      {event.kind === 'single' && (
        <label className="block text-sm font-medium">
          Distancia
          <select name="distance" required defaultValue="" className={`${FIELD} mt-1`}>
            <option value="" disabled>
              Elige una distancia
            </option>
            {event.distances_km.map((km) => (
              <option key={km} value={km}>
                {formatDistance(km)}
              </option>
            ))}
          </select>
        </label>
      )}

      <fieldset>
        <legend className="text-sm font-medium">Modalidad</legend>
        <div className="mt-1 space-y-2">
          {(
            [
              ['digital', 'Solo digital', event.digital_price],
              ['kit', 'Kit físico', event.kit_price],
            ] as const
          ).map(
            ([value, label, price]) =>
              price !== null && (
                <label key={value} className={OPTION}>
                  <input
                    type="radio"
                    name="modality"
                    checked={modality === value}
                    onChange={() => setModality(value)}
                    className="size-4 accent-moss-dark"
                  />
                  <span className="flex-1">{label}</span>
                  <span className="font-semibold">{money(price)}</span>
                </label>
              )
          )}
        </div>
      </fieldset>

      {isKit && event.kit_sizes.length > 0 && (
        <label className="block text-sm font-medium">
          Talla
          <select name="size" required defaultValue="" className={`${FIELD} mt-1`}>
            <option value="" disabled>
              Elige una talla
            </option>
            {event.kit_sizes.map((size) => (
              <option key={size}>{size}</option>
            ))}
          </select>
        </label>
      )}

      {isKit && event.shipping_price === null && (
        <p className="text-sm text-stone-600">Tu kit se recoge en la tienda.</p>
      )}
      {isKit && event.shipping_price !== null && (
        <fieldset>
          <legend className="text-sm font-medium">Entrega del kit</legend>
          <div className="mt-1 space-y-2">
            {(
              [
                ['pickup', 'Recoger en la tienda', 0],
                ['shipping', 'Envío', event.shipping_price],
              ] as const
            ).map(([value, label, price]) => (
              <label key={value} className={OPTION}>
                <input
                  type="radio"
                  name="delivery"
                  checked={delivery === value}
                  onChange={() => setDelivery(value)}
                  className="size-4 accent-moss-dark"
                />
                <span className="flex-1">{label}</span>
                <span className="font-semibold">{price > 0 ? `+${money(price)}` : 'Gratis'}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {ships && (
        <label className="block text-sm font-medium">
          Dirección de envío
          <textarea
            name="address"
            required
            maxLength={300}
            rows={3}
            autoComplete="street-address"
            className={`${FIELD} mt-1`}
          />
        </label>
      )}

      <p className="flex justify-between border-t border-stone-300 pt-4 text-lg font-bold">
        <span>Total</span>
        <span>{money(total)}</span>
      </p>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <button disabled={pending} className={`${PRIMARY_BUTTON} w-full`}>
        {pending ? 'Inscribiendo...' : 'Inscribirme'}
      </button>
      <p className="text-sm text-stone-600">
        Pagas por transferencia o depósito. En el siguiente paso verás los datos de la cuenta.
      </p>
    </form>
  )
}
