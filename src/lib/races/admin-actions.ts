'use server'

import { randomBytes } from 'node:crypto'
import { refresh } from 'next/cache'
import { redirect } from 'next/navigation'
import { isValidDate } from '@/lib/cafe/format'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { getPaymentInstructions, isRaceOwner } from './dal'
import type { ActionResult, RaceEventInput } from './types'

const OWNER_ONLY = { ok: false as const, error: 'Solo el dueño puede administrar las carreras.' }

function fail(error: { code?: string; message: string }, fallback: string) {
  if (error.code === 'P0001') return { ok: false as const, error: error.message }
  console.error(fallback, error)
  return { ok: false as const, error: fallback }
}

const isPositive = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n > 0
const isPositiveOrNull = (n: unknown) => n === null || isPositive(n)

function findProblem(e: RaceEventInput): string | null {
  if (!e.name.trim() || e.name.length > 120) return 'Escribe el nombre de la carrera.'
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(e.slug)) {
    return 'La dirección web solo puede llevar minúsculas, números y guiones.'
  }
  // Son páginas de esta sección
  if (['admin', 'entrar', 'registro', 'mis-carreras'].includes(e.slug)) {
    return 'Esa dirección web está reservada. Elige otra.'
  }
  if (![e.starts_on, e.ends_on, e.registration_ends_on].every(isValidDate)) {
    return 'Completa las tres fechas.'
  }
  if (e.starts_on > e.ends_on) return 'La carrera no puede terminar antes de empezar.'
  if (e.registration_ends_on > e.ends_on) {
    return 'Las inscripciones no pueden cerrar después de que termine la carrera.'
  }
  if (e.kind === 'single' && (e.distances_km.length === 0 || !e.distances_km.every(isPositive))) {
    return 'Escribe al menos una distancia válida, por ejemplo: 5, 10, 21.'
  }
  if (e.kind === 'challenge' && e.goal_km === null && e.goal_elevation_m === null) {
    return 'El reto necesita una meta de kilómetros o de desnivel.'
  }
  if (![e.goal_km, e.goal_elevation_m, e.digital_price, e.kit_price].every(isPositiveOrNull)) {
    return 'Las metas y los precios deben ser mayores que cero.'
  }
  if (e.digital_price === null && e.kit_price === null) {
    return 'Escribe el precio de al menos una modalidad.'
  }
  if (e.shipping_price !== null && !(e.shipping_price === 0 || isPositive(e.shipping_price))) {
    return 'El precio de envío no es válido.'
  }
  return null
}

export async function saveEvent(id: string | null, e: RaceEventInput): Promise<ActionResult> {
  if (!(await isRaceOwner())) return OWNER_ONLY
  const problem = findProblem(e)
  if (problem) return { ok: false, error: problem }
  if (e.status === 'open' && !(await getPaymentInstructions()).trim()) {
    return { ok: false, error: 'Antes de publicar, guarda los datos de pago en Carreras.' }
  }

  const single = e.kind === 'single'
  const values = {
    slug: e.slug,
    name: e.name.trim(),
    description: e.description.trim(),
    kind: e.kind,
    status: e.status,
    starts_on: e.starts_on,
    ends_on: e.ends_on,
    registration_ends_on: e.registration_ends_on,
    distances_km: single ? e.distances_km : [],
    goal_km: single ? null : e.goal_km,
    goal_elevation_m: single ? null : e.goal_elevation_m,
    digital_price: e.digital_price,
    kit_price: e.kit_price,
    kit_sizes: e.kit_sizes,
    shipping_price: e.shipping_price,
  }

  const supabase = await createClient()
  const { error } = id
    ? await supabase.from('race_events').update(values).eq('id', id)
    : await supabase.from('race_events').insert(values)
  if (error?.code === '23505') {
    return { ok: false, error: 'Ya hay una carrera con esa dirección web.' }
  }
  if (error) return fail(error, 'No se pudo guardar la carrera.')
  redirect(id ? `/carreras/admin/${id}` : '/carreras/admin')
}

export async function deleteEvent(id: string): Promise<ActionResult> {
  if (!(await isRaceOwner())) return OWNER_ONLY
  const supabase = await createClient()
  const { error } = await supabase.from('race_events').delete().eq('id', id)
  if (error?.code === '23503') {
    return { ok: false, error: 'Ya tiene inscripciones, así que no se puede eliminar. Ciérrala.' }
  }
  if (error) return fail(error, 'No se pudo eliminar la carrera.')
  redirect('/carreras/admin')
}

export async function savePaymentInstructions(text: string): Promise<ActionResult> {
  if (!(await isRaceOwner())) return OWNER_ONLY
  if (!text.trim()) return { ok: false, error: 'Escribe los datos de la cuenta.' }
  const supabase = await createClient()
  const { error } = await supabase
    .from('race_settings')
    .update({ payment_instructions: text.trim() })
    .eq('id', true)
  if (error) return fail(error, 'No se pudieron guardar los datos de pago.')
  refresh()
  return { ok: true, data: undefined }
}

export async function reviewRegistration(
  id: string,
  status: 'confirmed' | 'rejected' | 'cancelled',
  note: string,
  receiptPath: string | null
): Promise<ActionResult> {
  if (!(await isRaceOwner())) return OWNER_ONLY
  const supabase = await createClient()
  const { error } = await supabase.rpc('race_review_registration', {
    p_id: id,
    p_status: status,
    p_note: note,
    p_receipt_path: receiptPath,
  })
  refresh()
  if (error) return fail(error, 'No se pudo guardar la revisión.')
  return { ok: true, data: undefined }
}

// Mientras no haya servicio de correo, es la forma de recuperar una cuenta
export async function resetRunnerPassword(registrationId: string): Promise<ActionResult<string>> {
  if (!(await isRaceOwner())) return OWNER_ONLY
  const fallback = 'No se pudo cambiar la contraseña.'

  const admin = createAdminClient()
  const { data, error } = await admin
    .from('race_registrations')
    .select('user_id')
    .eq('id', registrationId)
    .maybeSingle()
  if (error) return fail(error, fallback)
  if (!data?.user_id) return { ok: false, error: 'Esta persona ya no tiene cuenta.' }

  // Las cuentas del personal se manejan en Café > Personal
  const { data: account, error: accountError } = await admin.auth.admin.getUserById(data.user_id)
  if (accountError) return fail(accountError, fallback)
  if (account.user.app_metadata.runner !== true) {
    return { ok: false, error: 'Es una cuenta del personal. Cámbiala en Café, Personal.' }
  }

  const password = randomBytes(9).toString('base64url')
  const updated = await admin.auth.admin.updateUserById(data.user_id, { password })
  if (updated.error) return fail(updated.error, fallback)
  return { ok: true, data: password }
}
