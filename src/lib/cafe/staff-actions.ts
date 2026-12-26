'use server'

import { randomBytes } from 'node:crypto'
import { refresh } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/admin'
import { getStaff } from './dal'
import type { ActionResult, CafeRole } from './types'

type Admin = ReturnType<typeof createAdminClient>

const OWNER_ONLY = 'Solo el dueño puede administrar al personal.'
const USERS_PER_PAGE = 200

const newPassword = () => randomBytes(9).toString('base64url')
const isRole = (value: unknown): value is CafeRole => value === 'owner' || value === 'barista'

async function getOwner() {
  const staff = await getStaff()
  return staff?.role === 'owner' ? staff : null
}

function fail(message: string, error: unknown): { ok: false; error: string } {
  console.error(message, error)
  return { ok: false, error: message }
}

async function findUser(admin: Admin, email: string) {
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: USERS_PER_PAGE })
    if (error) throw error
    const user = data.users.find((u) => u.email?.toLowerCase() === email)
    if (user) return user
    if (data.users.length < USERS_PER_PAGE) return null
  }
}

// Devuelve la contraseña inicial, o null si el correo ya tenía cuenta
export async function addStaff(input: {
  email: string
  name: string
  role: CafeRole
}): Promise<ActionResult<string | null>> {
  if (!(await getOwner())) return { ok: false, error: OWNER_ONLY }

  const email = String(input.email).trim().toLowerCase()
  const name = String(input.name).trim()
  if (!name) return { ok: false, error: 'Escribe el nombre.' }
  if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false, error: 'Escribe un correo válido.' }
  if (!isRole(input.role)) return { ok: false, error: 'Elige un rol.' }

  const admin = createAdminClient()
  const password = newPassword()
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true })

  let userId = created.data.user?.id ?? null
  if (created.error) {
    if (created.error.code !== 'email_exists') {
      return fail('No se pudo crear la cuenta.', created.error)
    }
    try {
      const user = await findUser(admin, email)
      // Los corredores crean su cuenta sin comprobar el correo: podría no ser suyo
      if (user?.app_metadata.runner === true) {
        return {
          ok: false,
          error: 'Ese correo ya tiene una cuenta de corredor. Usa otro correo para el café.',
        }
      }
      userId = user?.id ?? null
    } catch (error) {
      return fail('No se pudo buscar la cuenta.', error)
    }
  }
  if (!userId) return { ok: false, error: 'No se pudo crear la cuenta.' }

  const { error } = await admin
    .from('cafe_staff')
    .insert({ user_id: userId, name, role: input.role })

  if (error) {
    // No dejar una cuenta a medias
    if (created.data.user) await admin.auth.admin.deleteUser(userId)
    if (error.code === '23505') {
      return { ok: false, error: 'Esa persona ya está en la lista.' }
    }
    return fail('No se pudo dar el acceso.', error)
  }

  refresh()
  return { ok: true, data: created.error ? null : password }
}

export async function updateStaff(
  userId: string,
  input: { name: string; role: CafeRole; active: boolean }
): Promise<ActionResult> {
  const owner = await getOwner()
  if (!owner) return { ok: false, error: OWNER_ONLY }

  const name = String(input.name).trim()
  if (!name) return { ok: false, error: 'Escribe el nombre.' }
  if (!isRole(input.role) || typeof input.active !== 'boolean') {
    return { ok: false, error: 'Datos inválidos.' }
  }
  // Así siempre queda al menos un dueño con acceso
  if (userId === owner.user_id && (input.role !== 'owner' || !input.active)) {
    return { ok: false, error: 'No puedes quitarte tu propio acceso de dueño.' }
  }

  const { error } = await createAdminClient()
    .from('cafe_staff')
    .update({ name, role: input.role, active: input.active })
    .eq('user_id', userId)

  if (error) return fail('No se pudieron guardar los cambios.', error)
  refresh()
  return { ok: true, data: undefined }
}

export async function resetStaffPassword(userId: string): Promise<ActionResult<string>> {
  if (!(await getOwner())) return { ok: false, error: OWNER_ONLY }

  // Solo cuentas del café: no la de un cliente de la tienda
  const admin = createAdminClient()
  const { data: staff, error: staffError } = await admin
    .from('cafe_staff')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle()
  if (staffError) return fail('No se pudo cambiar la contraseña.', staffError)
  if (!staff) return { ok: false, error: 'Esa persona no está en la lista.' }

  const password = newPassword()
  const { error } = await admin.auth.admin.updateUserById(userId, { password })
  if (error) return fail('No se pudo cambiar la contraseña.', error)
  return { ok: true, data: password }
}
