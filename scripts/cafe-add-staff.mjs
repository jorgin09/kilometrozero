// Da acceso al café a una persona (o cambia su nombre y rol si ya lo tiene).
// Uso: node --env-file=.env.local scripts/cafe-add-staff.mjs correo "Nombre" dueño|barista
//
// Si el correo no tiene cuenta, la crea con una contraseña aleatoria y la muestra
// una sola vez. Usa fetch directo por la misma razón que seed-demo-products.mjs.

import { randomBytes } from 'node:crypto'

const ROLES = { dueño: 'owner', dueno: 'owner', barista: 'barista' }
const [email, name, roleArg] = process.argv.slice(2)
const role = ROLES[roleArg?.toLowerCase().normalize('NFC')]

if (!email?.includes('@') || !name?.trim() || !role) {
  console.error('Uso: node --env-file=.env.local scripts/cafe-add-staff.mjs correo "Nombre" dueño|barista')
  process.exit(1)
}

const base = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin
const key = process.env.SUPABASE_SERVICE_ROLE_KEY

async function api(path, options = {}) {
  const res = await fetch(`${base}${path}`, {
    ...options,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`${res.status} ${path}: ${text}`)
  return text ? JSON.parse(text) : null
}

async function findUser() {
  for (let page = 1; ; page++) {
    const { users } = await api(`/auth/v1/admin/users?page=${page}&per_page=200`)
    const user = users.find((u) => u.email?.toLowerCase() === email.toLowerCase())
    if (user || users.length < 200) return user
  }
}

// Falla aquí, antes de crear la cuenta, si falta ejecutar schema-cafe.sql
await api('/rest/v1/cafe_staff?select=user_id&limit=1')

let user = await findUser()
let password = null

// Los corredores crean su cuenta sin comprobar el correo: podría no ser suyo
if (user?.app_metadata?.runner) {
  console.error('Ese correo ya tiene una cuenta de corredor. Usa otro correo para el café.')
  process.exit(1)
}

if (!user) {
  password = randomBytes(12).toString('base64url')
  user = await api('/auth/v1/admin/users', {
    method: 'POST',
    body: JSON.stringify({ email, password, email_confirm: true }),
  })
}

await api('/rest/v1/cafe_staff?on_conflict=user_id', {
  method: 'POST',
  headers: { Prefer: 'resolution=merge-duplicates' },
  body: JSON.stringify({ user_id: user.id, name: name.trim(), role, active: true }),
})

console.log(`${name.trim()} ya tiene acceso como ${role === 'owner' ? 'dueño' : 'barista'}.`)
console.log(password ? `Contraseña: ${password}` : 'La cuenta ya existía: conserva su contraseña.')
