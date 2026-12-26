import type { Metadata } from 'next'
import Link from 'next/link'
import { TITLE } from '@/components/cafe/styles'
import { MyRegistrationCard } from '@/components/races/MyRegistrationCard'
import { getMyRegistrations, getPaymentInstructions } from '@/lib/races/dal'

export const metadata: Metadata = { title: 'Mis carreras · Kilómetro Zero' }

export default async function MyRacesPage() {
  const registrations = await getMyRegistrations()
  const instructions = await getPaymentInstructions()

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className={TITLE}>Mis carreras</h1>
      {registrations.length === 0 ? (
        <p className="mt-4 text-lg text-stone-600">
          Todavía no tienes inscripciones.{' '}
          <Link href="/carreras" className="text-ink underline">
            Ver carreras
          </Link>
        </p>
      ) : (
        <ul className="mt-6 space-y-5">
          {registrations.map((registration) => (
            <MyRegistrationCard
              key={registration.id}
              registration={registration}
              instructions={instructions}
            />
          ))}
        </ul>
      )}
    </div>
  )
}
