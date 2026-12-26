import { today } from '@/lib/cafe/format'
import type { RaceEvent, RaceStatus, Registration, RegistrationStatus } from './types'

export const REGISTRATION_LABELS: Record<RegistrationStatus, string> = {
  awaiting_payment: 'Falta la boleta',
  in_review: 'Pago en revisión',
  confirmed: 'Confirmada',
  rejected: 'Boleta rechazada',
  cancelled: 'Anulada',
}

export const EVENT_STATUS_LABELS: Record<RaceStatus, string> = {
  draft: 'Borrador',
  open: 'Publicada',
  closed: 'Cerrada',
}

// Para fechas AAAA-MM-DD, sin hora
export function formatDate(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('es-GT', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export function formatDates(event: Pick<RaceEvent, 'starts_on' | 'ends_on'>) {
  return event.starts_on === event.ends_on
    ? formatDate(event.starts_on)
    : `${formatDate(event.starts_on)} – ${formatDate(event.ends_on)}`
}

export function formatDistance(km: number) {
  return `${km}K`
}

export function formatGoal(event: RaceEvent) {
  if (event.kind === 'single') return event.distances_km.map(formatDistance).join(' · ')
  return [
    event.goal_km !== null && `${event.goal_km} km`,
    event.goal_elevation_m !== null && `${event.goal_elevation_m.toLocaleString('en-US')} m D+`,
  ]
    .filter(Boolean)
    .join(' · ')
}

export function describeRegistration(r: Registration) {
  return [
    r.distance_km !== null && formatDistance(r.distance_km),
    r.modality === 'kit' ? 'Kit físico' : 'Solo digital',
    r.kit_size && `Talla ${r.kit_size}`,
    r.delivery === 'pickup' && 'Recoge en la tienda',
    r.delivery === 'shipping' && 'Envío',
  ]
    .filter(Boolean)
    .join(' · ')
}

// Misma regla que race_register en schema-carreras.sql
export function canRegister(event: RaceEvent) {
  return event.status === 'open' && event.registration_ends_on >= today()
}
