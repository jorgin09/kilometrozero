import type { Metadata } from 'next'
import Image from 'next/image'
import { PrintButton } from '@/components/cafe/PrintButton'
import { requireStaff } from '@/lib/cafe/dal'

export const metadata: Metadata = {
  title: 'Código QR del menú · Café KM0',
  robots: { index: false },
}

const CARDS_PER_PAGE = 4

// Una hoja carta con cuatro tarjetas para recortar.
// public/qr-menu.svg apunta a https://kilometrozero.com.gt/menu
export default async function CafeQrPage() {
  await requireStaff()

  return (
    <main className="mx-auto w-full max-w-[200mm] py-6 print:py-0">
      <style>{'@page { margin: 8mm } @media print { body { background: #fff; min-height: 0 } }'}</style>

      <div className="mb-6 text-center print:hidden">
        <p className="mb-3 text-sm text-stone-600">
          Imprime en hoja carta y recorta las tarjetas para las mesas.
        </p>
        <PrintButton auto={false} />
      </div>

      <div className="grid grid-cols-2 bg-white text-black">
        {Array.from({ length: CARDS_PER_PAGE }, (_, i) => (
          <section
            key={i}
            className="flex break-inside-avoid flex-col items-center justify-center border border-dashed border-stone-400 px-2 py-5 text-center print:h-[128mm]"
          >
            <Image
              src="/logo-km0-final.png"
              alt="Kilómetro Zero — Adventure"
              width={803}
              height={423}
              priority
              className="h-auto w-3/5"
            />
            <p className="mt-3 text-2xl font-extrabold uppercase">Ve nuestro menú</p>
            <img src="/qr-menu.svg" alt="Código QR del menú" className="w-3/5" />
            <p className="text-sm">Escanea con la cámara de tu celular</p>
            <p className="text-sm font-semibold">kilometrozero.com.gt/menu</p>
          </section>
        ))}
      </div>
    </main>
  )
}
