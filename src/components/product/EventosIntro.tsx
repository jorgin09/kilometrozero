import Image from 'next/image'
import Link from 'next/link'

const RUTAS = [
  { reto: 'Sendero Volcán de Agua', distancia: '15.4 km', dplus: '1,565 m', ventana: '4 semanas' },
  { reto: 'Cráter de Acatenango', distancia: '11.8 km', dplus: '1,700 m', ventana: '4 semanas' },
  { reto: 'Anillo Pacaya–Fuego', distancia: '32.0 km', dplus: '2,900 m', ventana: '8 semanas' },
]

const KITS = [
  { modalidad: 'Solo Digital', incluye: 'Medalla 3D, dorsal digital, certificado PDF', precio: 'Q250' },
  { modalidad: 'Kit Físico', incluye: '+ medalla coleccionable, dorsal impreso, buff técnico', precio: 'Q450' },
]

function Tramo({
  numero,
  titulo,
  marcador,
  children,
}: {
  numero: string
  titulo: string
  marcador: string
  children: React.ReactNode
}) {
  return (
    <div className="border-t border-stone-200 py-10">
      <div className="flex flex-wrap items-baseline gap-3">
        <span className="rounded bg-moss/10 px-2 py-0.5 text-[11px] font-semibold text-moss-dark">
          {numero}
        </span>
        <span className="ml-auto text-xs text-stone-400">{marcador}</span>
      </div>
      <h3 className="mt-2 text-xl font-extrabold uppercase tracking-tight text-ink md:text-2xl">
        {titulo}
      </h3>
      <div className="mt-4 space-y-4 text-sm leading-relaxed text-stone-600">
        {children}
      </div>
    </div>
  )
}

export function EventosBanner() {
  return (
    <div className="relative -mx-[calc(50vw-50%)] mb-10 h-[45vh] min-h-[280px] w-screen overflow-hidden bg-stone-900">
      <Image
        src="https://images.unsplash.com/photo-1504025468847-0e438279542c?w=1800&q=80"
        alt="Corredor de trail frente a una montaña nevada"
        fill
        priority
        className="object-cover"
        sizes="100vw"
      />
    </div>
  )
}

export function EventosIntro() {
  return (
    <section className="mb-14 border-b border-stone-200 pb-4">
      <div className="flex items-center gap-2">
        <span className="h-1.5 w-1.5 rounded-full bg-moss" />
        <span className="text-xs font-semibold uppercase tracking-widest text-stone-500">
          Kilómetro Zero · Próximamente
        </span>
      </div>
      <h2 className="mt-3 text-3xl font-extrabold uppercase tracking-tight text-ink md:text-5xl">
        Carreras y Retos Virtuales
      </h2>
      <p className="mt-4 max-w-2xl text-sm text-stone-600 md:text-base">
        Una sección permanente donde cualquier corredor —esté en cualquier ciudad de
        Guatemala o en su cinta en casa— convierte los kilómetros que ya corre en una
        carrera con dorsal, mapa y medalla.
      </p>
      <Link
        href="/carreras"
        className="mb-10 mt-6 inline-flex min-h-12 items-center bg-ink px-8 text-xs font-semibold uppercase tracking-widest text-paper hover:bg-moss-dark"
      >
        Ver carreras
      </Link>

      <Tramo numero="TRAMO 01" titulo="Cómo funciona" marcador="5K · 10K · 21K · acumulativos">
        <p>
          <strong className="text-ink">Un solo intento (contra el reloj):</strong> el corredor
          elige 5K, 10K o 21K, corre dentro de las fechas del evento y sube su actividad desde
          su reloj o app con GPS.
        </p>
        <p>
          <strong className="text-ink">Acumulativos (distancia o D+):</strong> el corredor suma
          kilómetros o desnivel positivo de varias actividades hasta completar una ruta real
          tematizada con los volcanes de Guatemala.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-[11px] uppercase tracking-widest text-stone-400">
                <th className="border-b border-stone-200 py-2 pr-4 font-semibold">Reto</th>
                <th className="border-b border-stone-200 py-2 pr-4 font-semibold">Distancia</th>
                <th className="border-b border-stone-200 py-2 pr-4 font-semibold">D+</th>
                <th className="border-b border-stone-200 py-2 font-semibold">Ventana</th>
              </tr>
            </thead>
            <tbody>
              {RUTAS.map((r) => (
                <tr key={r.reto}>
                  <td className="border-b border-stone-100 py-2 pr-4 text-ink">{r.reto}</td>
                  <td className="border-b border-stone-100 py-2 pr-4">{r.distancia}</td>
                  <td className="border-b border-stone-100 py-2 pr-4">{r.dplus}</td>
                  <td className="border-b border-stone-100 py-2">{r.ventana}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          <strong className="text-ink">Mapa de progreso:</strong> cada kilómetro mueve
          el marcador sobre la ruta real. Al llegar a un punto de interés, el corredor gana
          una insignia y una postal descargable de esa parada.
        </p>
        <p>
          <strong className="text-ink">Recompensas:</strong> medalla 3D, dorsal digital con nombre y número, e insignias por hito (10K, 1,000 m
          D+ acumulados, racha de 7 días).
        </p>
      </Tramo>

      <Tramo numero="TRAMO 02" titulo="Elige tu modalidad" marcador="Solo digital o kit físico">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-[11px] uppercase tracking-widest text-stone-400">
                <th className="border-b border-stone-200 py-2 pr-4 font-semibold">Modalidad</th>
                <th className="border-b border-stone-200 py-2 pr-4 font-semibold">Incluye</th>
                <th className="border-b border-stone-200 py-2 font-semibold">Precio</th>
              </tr>
            </thead>
            <tbody>
              {KITS.map((k) => (
                <tr key={k.modalidad}>
                  <td className="border-b border-stone-100 py-2 pr-4 text-ink">{k.modalidad}</td>
                  <td className="border-b border-stone-100 py-2 pr-4">{k.incluye}</td>
                  <td className="border-b border-stone-100 py-2">{k.precio}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Tramo>
    </section>
  )
}
