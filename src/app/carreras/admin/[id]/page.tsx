import Link from 'next/link'
import { TITLE } from '@/components/cafe/styles'
import { RegistrationReview } from '@/components/races/RegistrationReview'
import { money, sumMoney } from '@/lib/cafe/format'
import { getEventForOwner, getRegistrations } from '@/lib/races/dal'
import { EVENT_STATUS_LABELS, formatDates, formatGoal } from '@/lib/races/format'

export default async function RaceAdminPage({ params }: { params: Promise<{ id: string }> }) {
  const event = await getEventForOwner((await params).id)
  const registrations = await getRegistrations(event.id)
  const confirmed = registrations.filter((r) => r.status === 'confirmed')

  return (
    <>
      <Link href="/carreras/admin" className="inline-flex min-h-11 items-center text-sm underline">
        Todas las carreras
      </Link>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6">
        <h1 className={`${TITLE} break-words`}>{event.name}</h1>
        <div className="flex gap-5 text-sm">
          <Link href={`/carreras/${event.slug}`} className="flex min-h-11 items-center underline">
            Ver página
          </Link>
          <Link
            href={`/carreras/admin/${event.id}/editar`}
            className="flex min-h-11 items-center underline"
          >
            Editar carrera
          </Link>
        </div>
      </div>
      <p className="text-stone-600">
        {EVENT_STATUS_LABELS[event.status]} · {formatGoal(event)} · {formatDates(event)}
      </p>
      <p className="mt-3 text-lg font-semibold">
        {confirmed.length} {confirmed.length === 1 ? 'confirmada' : 'confirmadas'} ·{' '}
        {money(sumMoney(confirmed.map((r) => r.total)))}
      </p>

      {registrations.length === 0 && (
        <p className="py-10 text-stone-600">Todavía no hay inscripciones.</p>
      )}
      <RegistrationReview registrations={registrations} />
    </>
  )
}
