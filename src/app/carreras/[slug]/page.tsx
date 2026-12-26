import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { PRIMARY_BUTTON } from '@/components/cafe/styles'
import { RegistrationForm } from '@/components/races/RegistrationForm'
import { money } from '@/lib/cafe/format'
import { canRegister, formatDate, formatDates, formatGoal } from '@/lib/races/format'
import { getEventBySlug, getRunner, isRegistered } from '@/lib/races/dal'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const event = await getEventBySlug((await params).slug)
  return event ? { title: `${event.name} · Kilómetro Zero` } : {}
}

export default async function RacePage({ params }: Props) {
  const event = await getEventBySlug((await params).slug)
  if (!event) notFound()
  const [runner, registered] = await Promise.all([getRunner(), isRegistered(event.id)])
  const open = canRegister(event)

  const facts = [
    [event.kind === 'single' ? 'Distancias' : 'Meta', formatGoal(event)],
    ['Fechas', formatDates(event)],
    ['Inscripciones hasta', formatDate(event.registration_ends_on)],
    ...(event.digital_price !== null ? [['Solo digital', money(event.digital_price)]] : []),
    ...(event.kit_price !== null ? [['Kit físico', money(event.kit_price)]] : []),
  ]

  return (
    <div className="grid gap-10 md:grid-cols-[1fr_minmax(0,24rem)]">
      <div>
        {event.status === 'draft' && (
          <p className="mb-4 bg-ink px-4 py-3 text-sm font-semibold text-paper">
            Borrador: solo tú puedes ver esta página.
          </p>
        )}
        <h1 className="break-words text-4xl font-extrabold uppercase tracking-tight">
          {event.name}
        </h1>
        <p className="mt-2 text-lg text-stone-700">
          {event.kind === 'single'
            ? 'Un solo intento, contra el reloj.'
            : 'Suma varias actividades hasta completar la meta.'}
        </p>
        <dl className="mt-6 divide-y divide-stone-300 border-y border-stone-300">
          {facts.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-6 py-3">
              <dt className="text-stone-600">{label}</dt>
              <dd className="text-right font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        {event.description && (
          <p className="mt-6 whitespace-pre-line break-words leading-relaxed">
            {event.description}
          </p>
        )}
      </div>

      <section className="self-start border border-stone-300 bg-white p-5">
        <h2 className="text-xl font-bold">Inscripción</h2>
        {registered ? (
          <>
            <p className="mt-2">Ya estás inscrito en esta carrera.</p>
            <Link
              href="/carreras/mis-carreras"
              className={`${PRIMARY_BUTTON} mt-4 inline-flex items-center`}
            >
              Ver mi inscripción
            </Link>
          </>
        ) : !open ? (
          <p className="mt-2">Las inscripciones están cerradas.</p>
        ) : runner ? (
          <RegistrationForm event={event} defaultName={runner.name} />
        ) : (
          <>
            <p className="mt-2">Para inscribirte necesitas una cuenta. Toma un minuto.</p>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
              <Link
                href={`/carreras/registro?volver=/carreras/${event.slug}`}
                className={`${PRIMARY_BUTTON} inline-flex items-center`}
              >
                Crear cuenta
              </Link>
              <Link
                href={`/carreras/entrar?volver=/carreras/${event.slug}`}
                className="inline-flex min-h-11 items-center underline"
              >
                Ya tengo cuenta
              </Link>
            </div>
          </>
        )}
      </section>
    </div>
  )
}
