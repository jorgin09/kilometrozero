'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import { FIELD, PRIMARY_BUTTON, TITLE } from '@/components/cafe/styles'
import { signIn, signUp } from '@/lib/races/actions'

export function AuthForm({ mode, returnTo }: { mode: 'entrar' | 'registro'; returnTo: string }) {
  const isNew = mode === 'registro'
  const [state, action, pending] = useActionState(isNew ? signUp : signIn, null)
  const other = isNew ? 'entrar' : 'registro'

  return (
    <>
      <h1 className={TITLE}>{isNew ? 'Crea tu cuenta' : 'Entra a tu cuenta'}</h1>
      <form action={action} className="mt-6 space-y-4">
        <input type="hidden" name="volver" value={returnTo} />
        {isNew && (
          <label className="block text-sm font-medium">
            Nombre completo
            <input
              name="name"
              autoComplete="name"
              required
              maxLength={80}
              defaultValue={state?.name}
              className={`${FIELD} mt-1`}
            />
          </label>
        )}
        <label className="block text-sm font-medium">
          Correo
          <input
            name="email"
            type="email"
            autoComplete="username"
            required
            defaultValue={state?.email}
            className={`${FIELD} mt-1`}
          />
        </label>
        <label className="block text-sm font-medium">
          Contraseña
          <input
            name="password"
            type="password"
            autoComplete={isNew ? 'new-password' : 'current-password'}
            required
            minLength={isNew ? 8 : undefined}
            className={`${FIELD} mt-1`}
          />
          {isNew && (
            <span className="mt-1 block font-normal text-stone-600">Mínimo 8 caracteres.</span>
          )}
        </label>
        {state && (
          <p role="alert" className="text-sm text-red-700">
            {state.error}
          </p>
        )}
        <button disabled={pending} className={`${PRIMARY_BUTTON} w-full`}>
          {pending ? 'Un momento...' : isNew ? 'Crear cuenta' : 'Entrar'}
        </button>
      </form>
      <Link
        href={`/carreras/${other}${returnTo ? `?volver=${encodeURIComponent(returnTo)}` : ''}`}
        className="mt-4 inline-flex min-h-11 items-center text-sm underline"
      >
        {isNew ? 'Ya tengo cuenta' : 'Crear una cuenta'}
      </Link>
      {!isNew && (
        <p className="text-sm text-stone-600">
          Si olvidaste tu contraseña, pídenos una nueva en la tienda.
        </p>
      )}
    </>
  )
}
