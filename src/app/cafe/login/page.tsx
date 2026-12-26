import type { Metadata } from 'next'
import Image from 'next/image'
import { redirect } from 'next/navigation'
import { LoginForm } from '@/components/cafe/LoginForm'
import { getStaff } from '@/lib/cafe/dal'

export const metadata: Metadata = {
  title: 'Café KM0 · Entrar',
  robots: { index: false },
}

export default async function CafeLoginPage() {
  if (await getStaff()) redirect('/cafe')

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <Image
          src="/logo-km0-final.png"
          alt="Kilómetro Zero"
          width={803}
          height={423}
          priority
          className="mx-auto h-24 w-auto"
        />
        <h1 className="mt-6 text-center text-2xl font-extrabold uppercase tracking-tight">
          Administración del café
        </h1>
        <LoginForm />
      </div>
    </main>
  )
}
