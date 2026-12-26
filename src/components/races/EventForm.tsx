'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { FIELD, PRIMARY_BUTTON, TITLE } from '@/components/cafe/styles'
import { deleteEvent, saveEvent } from '@/lib/races/admin-actions'
import type { ActionResult, RaceEvent, RaceKind, RaceStatus } from '@/lib/races/types'

const LABEL = 'block text-sm font-medium'
const HINT = 'mt-1 block font-normal text-stone-600'

function toSlug(name: string) {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

const splitList = (text: string) =>
  text
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)

export function EventForm({ event }: { event: RaceEvent | null }) {
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [kind, setKind] = useState<RaceKind>(event?.kind ?? 'single')
  const [slug, setSlug] = useState(event?.slug ?? '')
  const [slugEdited, setSlugEdited] = useState(event !== null)

  function run(action: () => Promise<ActionResult>) {
    startTransition(async () => {
      try {
        const result = await action()
        // Si todo sale bien, la acción redirige y no devuelve nada
        if (result && !result.ok) setError(result.error)
      } catch (error) {
        // La redirección también llega aquí como excepción: la maneja Next
        if (error instanceof Error && 'digest' in error) throw error
        setError('No hay conexión. Intenta de nuevo.')
      }
    })
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const text = (name: string) => String(data.get(name) ?? '').trim()
    const number = (name: string) => (text(name) === '' ? null : Number(text(name)))
    run(() =>
      saveEvent(event?.id ?? null, {
        name: text('name'),
        slug,
        description: text('description'),
        kind,
        status: text('status') as RaceStatus,
        starts_on: text('starts_on'),
        ends_on: text('ends_on'),
        registration_ends_on: text('registration_ends_on'),
        distances_km: splitList(text('distances')).map(Number),
        goal_km: number('goal_km'),
        goal_elevation_m: number('goal_elevation_m'),
        digital_price: number('digital_price'),
        kit_price: number('kit_price'),
        kit_sizes: splitList(text('kit_sizes')),
        shipping_price: number('shipping_price'),
      })
    )
  }

  const price = (name: 'digital_price' | 'kit_price' | 'shipping_price', label: string, hint: string) => (
    <label className={LABEL}>
      {label}
      <input
        name={name}
        type="number"
        min="0"
        step="0.01"
        inputMode="decimal"
        defaultValue={event?.[name] ?? ''}
        className={`${FIELD} mt-1`}
      />
      <span className={HINT}>{hint}</span>
    </label>
  )
  const date = (name: 'starts_on' | 'ends_on' | 'registration_ends_on', label: string) => (
    <label className={LABEL}>
      {label}
      <input
        name={name}
        type="date"
        required
        defaultValue={event?.[name]}
        className={`${FIELD} mt-1`}
      />
    </label>
  )

  return (
    <form onSubmit={submit} className="mx-auto max-w-2xl space-y-5">
      <h1 className={TITLE}>{event ? 'Editar carrera' : 'Nueva carrera'}</h1>
      <label className={LABEL}>
        Nombre
        <input
          name="name"
          required
          maxLength={120}
          defaultValue={event?.name}
          onChange={(e) => {
            if (!slugEdited) setSlug(toSlug(e.target.value))
          }}
          className={`${FIELD} mt-1`}
        />
      </label>
      <label className={LABEL}>
        Dirección web
        <input
          required
          value={slug}
          onChange={(e) => {
            setSlug(e.target.value)
            setSlugEdited(true)
          }}
          className={`${FIELD} mt-1`}
        />
        <span className={HINT}>kilometrozero.com.gt/carreras/{slug || '...'}</span>
      </label>
      <label className={LABEL}>
        Descripción
        <textarea
          name="description"
          rows={5}
          defaultValue={event?.description}
          className={`${FIELD} mt-1`}
        />
      </label>

      <label className={LABEL}>
        Tipo
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as RaceKind)}
          className={`${FIELD} mt-1`}
        >
          <option value="single">Un solo intento, contra el reloj</option>
          <option value="challenge">Reto acumulativo</option>
        </select>
      </label>
      {kind === 'single' ? (
        <label className={LABEL}>
          Distancias en kilómetros
          <input
            name="distances"
            required
            placeholder="5, 10, 21"
            defaultValue={event?.distances_km.join(', ')}
            className={`${FIELD} mt-1`}
          />
          <span className={HINT}>Sepáralas con comas.</span>
        </label>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2">
          <label className={LABEL}>
            Meta en kilómetros
            <input
              name="goal_km"
              type="number"
              min="0"
              step="0.01"
              defaultValue={event?.goal_km ?? ''}
              className={`${FIELD} mt-1`}
            />
          </label>
          <label className={LABEL}>
            Meta de desnivel positivo en metros
            <input
              name="goal_elevation_m"
              type="number"
              min="0"
              step="1"
              defaultValue={event?.goal_elevation_m ?? ''}
              className={`${FIELD} mt-1`}
            />
          </label>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-3">
        {date('starts_on', 'Empieza')}
        {date('ends_on', 'Termina')}
        {date('registration_ends_on', 'Último día de inscripción')}
      </div>
      <div className="grid gap-5 sm:grid-cols-3">
        {price('digital_price', 'Precio digital (Q)', 'Vacío si no se ofrece.')}
        {price('kit_price', 'Precio con kit (Q)', 'Vacío si no se ofrece.')}
        {price('shipping_price', 'Envío del kit (Q)', '0 si es gratis. Vacío si no hay envíos.')}
      </div>
      <label className={LABEL}>
        Tallas del kit
        <input
          name="kit_sizes"
          placeholder="S, M, L"
          defaultValue={event?.kit_sizes.join(', ')}
          className={`${FIELD} mt-1`}
        />
        <span className={HINT}>Sepáralas con comas. Vacío si el kit no lleva talla.</span>
      </label>
      <label className={LABEL}>
        Estado
        <select name="status" defaultValue={event?.status ?? 'draft'} className={`${FIELD} mt-1`}>
          <option value="draft">Borrador: solo la ves tú</option>
          <option value="open">Publicada: acepta inscripciones</option>
          <option value="closed">Cerrada: visible, sin inscripciones</option>
        </select>
      </label>

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <button disabled={pending} className={PRIMARY_BUTTON}>
          {pending ? 'Guardando...' : 'Guardar'}
        </button>
        <Link
          href={event ? `/carreras/admin/${event.id}` : '/carreras/admin'}
          className="inline-flex min-h-11 items-center text-sm underline"
        >
          Volver sin guardar
        </Link>
        {event && (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (confirm(`¿Eliminar ${event.name}?`)) run(() => deleteEvent(event.id))
            }}
            className="min-h-11 text-sm text-red-700 underline sm:ml-auto"
          >
            Eliminar carrera
          </button>
        )}
      </div>
    </form>
  )
}
