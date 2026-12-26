import 'server-only'

import { cache } from 'react'
import { notFound, redirect } from 'next/navigation'
import { getStaff } from '@/lib/cafe/dal'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import type { MyRegistration, RaceEvent, Registration, ReviewRegistration } from './types'

export const RECEIPTS_BUCKET = 'race-receipts'
const RECEIPT_URL_SECONDS = 60 * 60

// Supabase devuelve como máximo 1000 filas por consulta
const PAGE_SIZE = 1000

const EVENT_SELECT = `
  id, slug, name, description, kind, status, starts_on, ends_on, registration_ends_on,
  distances_km, goal_km, goal_elevation_m, digital_price, kit_price, kit_sizes, shipping_price
`
const REGISTRATION_SELECT = `
  id, runner_name, email, phone, distance_km, modality, kit_size, delivery, address, total,
  status, bib, receipt_path, receipt_at, review_note, reviewed_by_name, reviewed_at, created_at
`

export const getRunner = cache(async () => {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null
  const name = user.user_metadata.name
  return { id: user.id, name: typeof name === 'string' ? name : '' }
})

export async function requireRunner(returnTo: string) {
  const runner = await getRunner()
  if (!runner) redirect(`/carreras/entrar?volver=${encodeURIComponent(returnTo)}`)
  return runner
}

// El dueño del café administra también las carreras
export async function isRaceOwner() {
  return (await getStaff())?.role === 'owner'
}

export async function requireRaceOwner() {
  await requireRunner('/carreras/admin')
  if (!(await isRaceOwner())) notFound()
}

export async function getPublishedEvents(): Promise<RaceEvent[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('race_events')
    .select(EVENT_SELECT)
    .in('status', ['open', 'closed'])
    .order('starts_on', { ascending: false })
  if (error) throw new Error(`No se pudieron cargar las carreras: ${error.message}`)
  return data as RaceEvent[]
}

// Los borradores solo los devuelve la base de datos si quien pregunta es el dueño
export const getEventBySlug = cache(async (slug: string): Promise<RaceEvent | null> => {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('race_events')
    .select(EVENT_SELECT)
    .eq('slug', slug)
    .maybeSingle()
  if (error) throw new Error(`No se pudo cargar la carrera: ${error.message}`)
  return data as RaceEvent | null
})

export async function getMyRegistrations(): Promise<MyRegistration[]> {
  const runner = await requireRunner('/carreras/mis-carreras')
  const supabase = await createClient()
  // El filtro por usuario hace falta para el dueño, que puede ver todas
  const { data, error } = await supabase
    .from('race_registrations')
    .select(`${REGISTRATION_SELECT}, event:race_events(slug, name, kind, starts_on, ends_on)`)
    .eq('user_id', runner.id)
    .order('created_at', { ascending: false })
  if (error) throw new Error(`No se pudieron cargar tus carreras: ${error.message}`)
  return data as unknown as MyRegistration[]
}

export async function isRegistered(eventId: string): Promise<boolean> {
  const runner = await getRunner()
  if (!runner) return false
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('race_registrations')
    .select('id')
    .eq('event_id', eventId)
    .eq('user_id', runner.id)
    .in('status', ['awaiting_payment', 'in_review', 'confirmed', 'rejected'])
    .limit(1)
  if (error) throw new Error(`No se pudo consultar tu inscripción: ${error.message}`)
  return data.length > 0
}

export async function getPaymentInstructions(): Promise<string> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('race_settings')
    .select('payment_instructions')
    .maybeSingle()
  if (error) throw new Error(`No se pudieron cargar los datos de pago: ${error.message}`)
  return data?.payment_instructions ?? ''
}

export async function getAllEvents() {
  await requireRaceOwner()
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('race_events')
    .select(EVENT_SELECT)
    .order('starts_on', { ascending: false })
  if (error) throw new Error(`No se pudieron cargar las carreras: ${error.message}`)

  return Promise.all(
    (data as RaceEvent[]).map(async (event) => {
      const count = async (status: string) => {
        const { count, error } = await supabase
          .from('race_registrations')
          .select('id', { count: 'exact', head: true })
          .eq('event_id', event.id)
          .eq('status', status)
        if (error) throw new Error(`No se pudieron contar las inscripciones: ${error.message}`)
        return count ?? 0
      }
      const [inReview, confirmed] = await Promise.all([count('in_review'), count('confirmed')])
      return { ...event, inReview, confirmed }
    })
  )
}

export async function getEventForOwner(id: string): Promise<RaceEvent> {
  await requireRaceOwner()
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('race_events')
    .select(EVENT_SELECT)
    .eq('id', id)
    .maybeSingle()
  if (error) throw new Error(`No se pudo cargar la carrera: ${error.message}`)
  if (!data) notFound()
  return data as RaceEvent
}

export async function getRegistrations(eventId: string): Promise<ReviewRegistration[]> {
  await requireRaceOwner()
  const supabase = await createClient()
  const registrations: Registration[] = []

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('race_registrations')
      .select(REGISTRATION_SELECT)
      .eq('event_id', eventId)
      .order('created_at')
      .order('id')
      .range(from, from + PAGE_SIZE - 1)
    if (error) throw new Error(`No se pudieron cargar las inscripciones: ${error.message}`)
    registrations.push(...(data as Registration[]))
    if (data.length < PAGE_SIZE) break
  }

  const paths = registrations.flatMap((r) => r.receipt_path ?? [])
  const urls = new Map<string, string>()
  if (paths.length > 0) {
    const { data, error } = await createAdminClient()
      .storage.from(RECEIPTS_BUCKET)
      .createSignedUrls(paths, RECEIPT_URL_SECONDS)
    if (error) throw new Error(`No se pudieron cargar las boletas: ${error.message}`)
    for (const { path, signedUrl } of data) if (path && signedUrl) urls.set(path, signedUrl)
  }

  return registrations.map((r) => ({
    ...r,
    receipt_url: (r.receipt_path && urls.get(r.receipt_path)) ?? null,
  }))
}
