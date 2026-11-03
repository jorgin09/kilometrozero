import { Suspense } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { CartDrawer } from '@/components/cart/CartDrawer'
import { SearchBox } from '@/components/layout/SearchBox'

const NAV_LINK_CLASS =
  'relative py-2 hover:text-stone-500 before:absolute before:-top-2 before:left-0 before:h-0.5 before:w-full before:origin-center before:scale-x-0 before:bg-moss before:transition-transform before:duration-200 hover:before:scale-x-100'

export function Header() {
  return (
    <header className="sticky top-0 z-40 bg-paper">
      <div className="bg-ink text-paper text-center text-[11px] font-medium uppercase tracking-widest py-2">
        Envío gratis en compras mayores a Q500
      </div>

      <div className="border-b border-stone-200">
        <div className="mx-auto max-w-7xl px-4 h-24 flex items-center justify-between">
          <Link href="/tienda" className="flex items-center">
            <Image
              src="/logo-km0-final.png"
              alt="Kilómetro Zero — Adventure"
              width={803}
              height={423}
              priority
              className="h-[79px] w-auto"
            />
          </Link>

          <nav className="hidden md:flex gap-8 text-xs font-semibold uppercase tracking-widest text-ink">
            <Link href="/tienda/productos?categoria=eventos" className={NAV_LINK_CLASS}>
              Eventos
            </Link>
            <Link href="/tienda/productos" className={NAV_LINK_CLASS}>
              Todo
            </Link>
            <Link href="/tienda/productos?categoria=camisetas" className={NAV_LINK_CLASS}>
              Camisetas
            </Link>
            <Link href="/tienda/productos?categoria=calzado" className={NAV_LINK_CLASS}>
              Calzado
            </Link>
            <Link href="/tienda/productos?categoria=accesorios" className={NAV_LINK_CLASS}>
              Accesorios
            </Link>
          </nav>

          <div className="flex items-center gap-6">
            <Suspense fallback={<div className="hidden h-9 w-40 lg:block" />}>
              <SearchBox />
            </Suspense>
            <CartDrawer />
          </div>
        </div>
      </div>
    </header>
  )
}
