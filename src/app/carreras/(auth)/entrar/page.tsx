import type { Metadata } from 'next'
import { AuthForm } from '@/components/races/AuthForm'

export const metadata: Metadata = { title: 'Entrar · Carreras KM0' }

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ volver?: string | string[] }>
}) {
  const { volver } = await searchParams
  return <AuthForm mode="entrar" returnTo={typeof volver === 'string' ? volver : ''} />
}
