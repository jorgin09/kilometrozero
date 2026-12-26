'use client'

import { useActionState } from 'react'
import { signIn } from '@/lib/cafe/actions'
import { FIELD, PRIMARY_BUTTON } from './styles'

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, null)

  return (
    <form action={action} className="mt-8 space-y-4">
      <label className="block text-sm font-medium">
        Correo
        <input name="email" type="email" autoComplete="username" required className={`${FIELD} mt-1`} />
      </label>
      <label className="block text-sm font-medium">
        Contraseña
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={`${FIELD} mt-1`}
        />
      </label>
      {state && (
        <p role="alert" className="text-sm text-red-700">
          {state.error}
        </p>
      )}
      <button disabled={pending} className={`${PRIMARY_BUTTON} w-full`}>
        {pending ? 'Entrando...' : 'Entrar'}
      </button>
    </form>
  )
}
