import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { signOut } from '@/lib/races/actions'
import { getRunner, isRaceOwner } from '@/lib/races/dal'
import { MAPS_URL, STORE_ADDRESS, STORE_CITY } from '@/lib/store-info'

export const metadata: Metadata = {
  title: 'Carreras virtuales · Kilómetro Zero',
  description: 'Corre donde estés, sube tu resultado y gana tu dorsal con Kilómetro Zero.',
}

const NAV_LINK = 'flex min-h-11 items-center hover:underline'

export default async function RacesLayout({ children }: { children: React.ReactNode }) {
  const runner = await getRunner()
  const isOwner = runner !== null && (await isRaceOwner())

  return (
    <>
      <header className="border-b border-stone-300 print:hidden">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 px-5 py-3">
          <Link href="/tienda">
            <Image
              src="/logo-km0-final.png"
              alt="Kilómetro Zero, ir a la tienda"
              width={803}
              height={423}
              priority
              className="h-14 w-auto"
            />
          </Link>
          <nav className="flex flex-wrap items-center gap-x-5 text-sm font-semibold">
            <Link href="/carreras" className={NAV_LINK}>
              Carreras
            </Link>
            {isOwner && (
              <Link href="/carreras/admin" className={NAV_LINK}>
                Administrar
              </Link>
            )}
            {runner ? (
              <>
                <Link href="/carreras/mis-carreras" className={NAV_LINK}>
                  Mis carreras
                </Link>
                <form action={signOut}>
                  <button className={NAV_LINK}>Salir</button>
                </form>
              </>
            ) : (
              <Link href="/carreras/entrar" className={NAV_LINK}>
                Entrar
              </Link>
            )}
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8">{children}</main>
      <footer className="border-t border-stone-300 px-5 py-8 text-center text-sm text-stone-600 print:hidden">
        <a href={MAPS_URL} target="_blank" rel="noopener noreferrer" className="hover:underline">
          {STORE_ADDRESS}, {STORE_CITY}
        </a>
      </footer>
    </>
  )
}
