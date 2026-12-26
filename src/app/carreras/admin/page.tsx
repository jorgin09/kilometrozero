import Link from 'next/link'
import { PRIMARY_BUTTON, TITLE } from '@/components/cafe/styles'
import { PaymentInstructions } from '@/components/races/PaymentInstructions'
import { getAllEvents, getPaymentInstructions } from '@/lib/races/dal'
import { EVENT_STATUS_LABELS, formatDates, formatGoal } from '@/lib/races/format'

export default async function RacesAdminPage() {
  const events = await getAllEvents()
  const instructions = await getPaymentInstructions()

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className={TITLE}>Administrar carreras</h1>
        <Link href="/carreras/admin/nueva" className={`${PRIMARY_BUTTON} inline-flex items-center`}>
          Nueva carrera
        </Link>
      </div>

      {events.length === 0 ? (
        <p className="py-10 text-stone-600">Todavía no hay carreras.</p>
      ) : (
        <ul className="mt-6 divide-y divide-stone-200 border border-stone-300 bg-white">
          {events.map((event) => (
            <li key={event.id}>
              <Link
                href={`/carreras/admin/${event.id}`}
                className="group flex flex-wrap items-center justify-between gap-x-8 gap-y-1 p-4"
              >
                <span className="min-w-0">
                  <span className="block break-words font-semibold group-hover:underline">
                    {event.name}
                  </span>
                  <span className="block text-sm text-stone-600">
                    {EVENT_STATUS_LABELS[event.status]} · {formatGoal(event)} · {formatDates(event)}
                  </span>
                </span>
                <span className="text-sm">
                  {event.inReview > 0 && (
                    <strong className="mr-4 text-red-700">{event.inReview} por revisar</strong>
                  )}
                  {event.confirmed} {event.confirmed === 1 ? 'confirmada' : 'confirmadas'}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <PaymentInstructions key={instructions} current={instructions} />
    </>
  )
}
