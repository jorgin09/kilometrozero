import Link from 'next/link'
import { money } from '@/lib/cafe/format'
import { canRegister, formatDates, formatGoal } from '@/lib/races/format'
import { getPublishedEvents } from '@/lib/races/dal'
import type { RaceEvent } from '@/lib/races/types'

function EventList({ title, events }: { title: string; events: RaceEvent[] }) {
  if (events.length === 0) return null
  return (
    <section className="mt-10">
      <h2 className="border-b-2 border-ink pb-2 text-2xl font-extrabold">{title}</h2>
      <ul className="divide-y divide-stone-300">
        {events.map((event) => {
          const prices = [event.digital_price, event.kit_price].filter((p) => p !== null)
          return (
            <li key={event.id}>
              <Link
                href={`/carreras/${event.slug}`}
                className="group flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1 py-5"
              >
                <span className="min-w-0">
                  <span className="block break-words text-xl font-bold group-hover:underline">
                    {event.name}
                  </span>
                  <span className="mt-1 block text-stone-600">
                    {event.kind === 'single' ? 'Un solo intento' : 'Reto acumulativo'} ·{' '}
                    {formatGoal(event)}
                  </span>
                  <span className="block text-stone-600">{formatDates(event)}</span>
                </span>
                <span className="font-semibold">Desde {money(Math.min(...prices))}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export default async function RacesPage() {
  const events = await getPublishedEvents()

  return (
    <>
      <h1 className="text-4xl font-extrabold uppercase tracking-tight md:text-5xl">
        Carreras virtuales
      </h1>
      <p className="mt-3 max-w-xl text-lg text-stone-700">
        Corre donde estés: en la montaña, en tu ciudad o en la cinta de tu casa.
      </p>
      <EventList title="Inscripciones abiertas" events={events.filter(canRegister)} />
      <EventList title="Inscripciones cerradas" events={events.filter((e) => !canRegister(e))} />
      {events.length === 0 && (
        <p className="py-16 text-lg text-stone-600">
          Estamos preparando la primera carrera. Vuelve pronto.
        </p>
      )}
    </>
  )
}
