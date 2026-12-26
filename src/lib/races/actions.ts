'use server'

import { randomUUID } from 'node:crypto'
import { refresh } from 'next/cache'
import { redirect } from 'next/navigation'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { getRunner, RECEIPTS_BUCKET } from './dal'
import type { ActionResult, RegistrationInput } from './types'

const SESSION_ENDED = 'Tu sesión terminó. Vuelve a iniciar sesión.'
const MIN_PASSWORD = 8

const RECEIPT_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
}

// P0001 son los errores que escribimos en schema-carreras.sql, pensados para mostrarse
function fail(error: { code?: string; message: string }, fallback: string) {
  if (error.code === 'P0001') return { ok: false as const, error: error.message }
  console.error(fallback, error)
  return { ok: false as const, error: fallback }
}

// Solo rutas de esta sección, para que nadie use el login para redirigir a otro sitio
function safeReturn(value: FormDataEntryValue | null) {
  const path = String(value ?? '')
  return /^\/carreras(\/[a-z0-9/-]*)?$/.test(path) ? path : '/carreras/mis-carreras'
}

export type AuthState = { error: string; email: string; name: string } | null

export async function signIn(_state: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get('email') ?? '').trim()
  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password: String(formData.get('password') ?? ''),
  })

  if (error) {
    if (error.code === 'invalid_credentials' || error.code === 'validation_failed') {
      return { error: 'Correo o contraseña incorrectos.', email, name: '' }
    }
    console.error('Error al iniciar sesión:', error)
    return { error: 'No se pudo iniciar sesión. Intenta de nuevo.', email, name: '' }
  }
  redirect(safeReturn(formData.get('volver')))
}

export async function signUp(_state: AuthState, formData: FormData): Promise<AuthState> {
  const name = String(formData.get('name') ?? '').trim()
  const email = String(formData.get('email') ?? '').trim().toLowerCase()
  const password = String(formData.get('password') ?? '')
  const failed = (error: string): AuthState => ({ error, email, name })

  if (!name || name.length > 80) return failed('Escribe tu nombre completo.')
  if (!/^\S+@\S+\.\S+$/.test(email)) return failed('Escribe un correo válido.')
  if (password.length < MIN_PASSWORD) {
    return failed(`La contraseña necesita al menos ${MIN_PASSWORD} caracteres.`)
  }

  // Se crea desde el servidor porque todavía no hay servicio de correo para
  // confirmar cuentas. Por eso se marca: el correo no está comprobado, y addStaff
  // (lib/cafe/staff-actions.ts) no le da acceso al café a una cuenta así.
  const { error } = await createAdminClient().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { name },
    app_metadata: { runner: true },
  })
  if (error?.code === 'email_exists') {
    return failed('Ya existe una cuenta con ese correo. Entra con tu contraseña.')
  }
  if (error?.code === 'weak_password') return failed('Elige una contraseña más segura.')
  if (error) {
    console.error('Error al crear la cuenta:', error)
    return failed('No se pudo crear la cuenta. Intenta de nuevo.')
  }

  const supabase = await createClient()
  const signedIn = await supabase.auth.signInWithPassword({ email, password })
  if (signedIn.error) {
    console.error('Error al iniciar sesión:', signedIn.error)
    return failed('Tu cuenta ya está creada. Entra con tu correo y contraseña.')
  }
  redirect(safeReturn(formData.get('volver')))
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut({ scope: 'local' })
  redirect('/carreras')
}

export async function register(input: RegistrationInput): Promise<ActionResult> {
  if (!(await getRunner())) return { ok: false, error: SESSION_ENDED }

  const supabase = await createClient()
  const { error } = await supabase.rpc('race_register', {
    p_event_id: input.eventId,
    p_runner_name: input.runnerName,
    p_phone: input.phone,
    p_distance_km: input.distanceKm,
    p_modality: input.modality,
    p_kit_size: input.kitSize,
    p_delivery: input.delivery,
    p_address: input.address,
    p_expected_total: input.expectedTotal,
  })
  if (error) return fail(error, 'No se pudo completar la inscripción.')
  redirect('/carreras/mis-carreras')
}

// La boleta va directo del navegador a Supabase con un permiso temporal:
// Vercel no acepta archivos de más de 4.5 MB.
export async function startReceiptUpload(
  registrationId: string,
  type: string
): Promise<ActionResult<{ path: string; token: string }>> {
  const runner = await getRunner()
  if (!runner) return { ok: false, error: SESSION_ENDED }
  if (!Object.hasOwn(RECEIPT_EXTENSIONS, type)) {
    return { ok: false, error: 'Sube una foto (JPG, PNG o WebP) o un PDF.' }
  }

  const supabase = await createClient()
  const { data: registration, error } = await supabase
    .from('race_registrations')
    .select('id')
    .eq('id', registrationId)
    .eq('user_id', runner.id)
    .in('status', ['awaiting_payment', 'in_review', 'rejected'])
    .maybeSingle()
  if (error) return fail(error, 'No se pudo preparar la boleta.')
  if (!registration) return { ok: false, error: 'Esta inscripción ya no espera una boleta.' }

  const path = `${registration.id}/${randomUUID()}.${RECEIPT_EXTENSIONS[type]}`
  const upload = await createAdminClient()
    .storage.from(RECEIPTS_BUCKET)
    .createSignedUploadUrl(path)
  if (upload.error) return fail(upload.error, 'No se pudo preparar la boleta.')
  return { ok: true, data: { path, token: upload.data.token } }
}

export async function submitReceipt(registrationId: string, path: string): Promise<ActionResult> {
  if (!(await getRunner())) return { ok: false, error: SESSION_ENDED }

  const supabase = await createClient()
  const { error } = await supabase.rpc('race_submit_receipt', {
    p_id: registrationId,
    p_path: path,
  })
  refresh()
  if (error) return fail(error, 'No se pudo enviar la boleta.')
  return { ok: true, data: undefined }
}

export async function cancelRegistration(registrationId: string): Promise<ActionResult> {
  if (!(await getRunner())) return { ok: false, error: SESSION_ENDED }

  const supabase = await createClient()
  const { error } = await supabase.rpc('race_cancel_registration', { p_id: registrationId })
  refresh()
  if (error) return fail(error, 'No se pudo anular la inscripción.')
  return { ok: true, data: undefined }
}
