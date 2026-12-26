import type { Metadata } from 'next'
import Image from 'next/image'

export const metadata: Metadata = {
  title: 'Kilómetro Zero — Te esperamos',
  description: 'Equipo técnico para trail running y montaña. Te esperamos.',
}

// Abre la ruta hasta el local en Google Maps
const MAPS_URL =
  'https://www.google.com/maps/dir/?api=1&destination=14.837181,-91.520087'

export default function ProximamentePage() {
  return (
    <div className="group relative flex min-h-screen flex-col items-center justify-center gap-10 overflow-hidden bg-ink px-6 py-16 text-center">
      {/* Macro mottling: uneven dark patches, like cooled lava rock */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 60% 50% at 15% 20%, rgba(0,0,0,0.55) 0%, transparent 60%),' +
            'radial-gradient(ellipse 50% 60% at 85% 15%, rgba(113,118,94,0.15) 0%, transparent 55%),' +
            'radial-gradient(ellipse 70% 55% at 75% 85%, rgba(0,0,0,0.5) 0%, transparent 60%),' +
            'radial-gradient(ellipse 55% 45% at 20% 90%, rgba(70,67,54,0.55) 0%, transparent 55%)',
        }}
      />

      {/* Fine grain: the granular stone texture, always visible, deepens on hover */}
      <div
        aria-hidden
        className="km0-grain pointer-events-none absolute inset-0 bg-[url('data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%22220%22%20height%3D%22220%22%3E%3Cfilter%20id%3D%22n%22%3E%3CfeTurbulence%20type%3D%22fractalNoise%22%20baseFrequency%3D%220.9%22%20numOctaves%3D%223%22%20stitchTiles%3D%22stitch%22%2F%3E%3CfeColorMatrix%20type%3D%22matrix%22%20values%3D%220%200%200%200%200%20%200%200%200%200%200%20%200%200%200%200%200%20%200%200%200%200.9%200%22%2F%3E%3C%2Ffilter%3E%3Crect%20width%3D%22100%25%22%20height%3D%22100%25%22%20filter%3D%22url(%23n)%22%2F%3E%3C%2Fsvg%3E')] opacity-50 mix-blend-overlay transition-opacity duration-700 ease-out group-hover:opacity-70"
      />

      <div className="km0-lockup rounded-2xl bg-paper px-10 py-8 shadow-[0_30px_60px_-15px_rgba(0,0,0,0.6)] transition-[transform,box-shadow] duration-500 ease-out hover:scale-105 hover:shadow-[0_45px_90px_-15px_rgba(0,0,0,0.75)] md:px-14 md:py-10">
        <Image
          src="/logo-km0-final.png"
          alt="Kilómetro Zero — Adventure"
          width={803}
          height={423}
          priority
          className="h-auto w-full max-w-sm md:max-w-md"
        />
      </div>

      <div className="flex flex-col items-center gap-4">
        <p className="km0-title inline-block text-4xl font-light uppercase tracking-[0.25em] text-moss transition-[transform,filter] duration-500 ease-out hover:scale-105 hover:drop-shadow-[0_25px_45px_rgba(0,0,0,0.6)] sm:text-5xl sm:tracking-[0.3em] md:text-6xl lg:text-7xl xl:text-8xl xl:tracking-[0.35em] min-[1700px]:text-9xl">
          Te esperamos
        </p>
        <p className="km0-sub inline-block text-sm font-semibold uppercase tracking-[0.3em] text-[#cfcabb] transition-[transform,filter] duration-500 ease-out hover:scale-105 hover:drop-shadow-[0_10px_20px_rgba(0,0,0,0.6)]">
          Quetzaltenango, Guatemala
        </p>
      </div>

      <div className="relative flex flex-col items-center gap-5">
        <address className="text-lg not-italic text-paper">15 Avenida 1-37</address>
        <a
          href={MAPS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-12 items-center border-2 border-paper px-8 text-sm font-semibold uppercase tracking-widest text-paper transition-colors hover:bg-paper hover:text-ink"
        >
          Cómo llegar
        </a>
      </div>
    </div>
  )
}
