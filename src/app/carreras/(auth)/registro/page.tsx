import type { Metadata } from 'next'
import { AuthForm } from '@/components/races/AuthForm'

export const metadata: Metadata = { title: 'Crear cuenta · Carreras KM0' }

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ volver?: string | string[] }>
}) {
  const { volver } = await searchParams
  return <AuthForm mode="registro" returnTo={typeof volver === 'string' ? volver : ''} />
}
