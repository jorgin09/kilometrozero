import type { Metadata } from 'next'
import Image from 'next/image'
import { money, SINGLE_SIZE } from '@/lib/cafe/format'
import { getPublicMenu } from '@/lib/cafe/public-menu'
import { MAPS_URL, STORE_ADDRESS, STORE_CITY } from '@/lib/store-info'

export const metadata: Metadata = {
  title: 'Menú del café · Kilómetro Zero',
  description: `Bebidas y comida del café Kilómetro Zero. ${STORE_ADDRESS}, ${STORE_CITY}.`,
}

// Al editar el menú se actualiza al momento (ver menuChanged en lib/cafe/actions.ts).
// Esto cubre los cambios hechos desde otro servidor o directamente en Supabase.
export const revalidate = 300

export default async function MenuPage() {
  const { categories, extras } = await getPublicMenu()

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-5 pb-16 pt-8">
      <Image
        src="/logo-km0-final.png"
        alt="Kilómetro Zero — Adventure"
        width={803}
        height={423}
        priority
        className="mx-auto h-auto w-48"
      />
      <h1 className="mt-6 text-center text-4xl font-extrabold uppercase tracking-tight">Menú</h1>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
        <p className="text-lg">Usamos granos de café El Injerto</p>
        <Image
          src="/logo-el-injerto.png"
          alt="El Injerto Coffee Experts"
          width={249}
          height={173}
          className="h-auto w-28"
        />
      </div>

      {categories.length === 0 && (
        <p className="py-16 text-center text-lg text-stone-600">
          Estamos preparando nuestro menú. Vuelve pronto.
        </p>
      )}

      {categories.length > 1 && (
        <nav
          aria-label="Categorías"
          className="sticky top-0 z-10 -mx-5 mt-6 flex gap-2 overflow-x-auto bg-paper px-5 py-3 sm:flex-wrap sm:justify-center"
        >
          {categories.map((category) => (
            <a
              key={category.id}
              href={`#${category.id}`}
              className="flex min-h-11 shrink-0 items-center border border-stone-400 px-4 text-sm font-semibold hover:border-ink"
            >
              {category.name}
            </a>
          ))}
        </nav>
      )}

      {categories.map((category) => (
        <section key={category.id} id={category.id} className="scroll-mt-20 pt-8">
          <h2 className="border-b-2 border-ink pb-2 text-2xl font-extrabold">{category.name}</h2>
          <ul className="divide-y divide-stone-300">
            {category.products.map((product) => (
              <li
                key={product.id}
                className="flex items-baseline justify-between gap-x-6 gap-y-1 py-4"
              >
                <h3 className="min-w-0 break-words text-lg font-semibold">{product.name}</h3>
                <ul className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:gap-6">
                  {product.sizes.map((size) => (
                    <li key={size.id} className="whitespace-nowrap">
                      {size.name !== SINGLE_SIZE && (
                        <span className="text-sm text-stone-600">{size.name} </span>
                      )}
                      <span className="text-lg font-semibold">{money(size.price)}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {categories.length > 0 && extras.length > 0 && (
        <section className="pt-10">
          <h2 className="border-b-2 border-ink pb-2 text-2xl font-extrabold">Extras</h2>
          <ul className="divide-y divide-stone-300">
            {extras.map((extra) => (
              <li key={extra.id} className="flex items-baseline justify-between gap-6 py-3">
                <span>{extra.name}</span>
                <span className="font-semibold">+{money(extra.price)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="mt-14 text-center">
        <address className="not-italic">
          <span className="block font-semibold">{STORE_ADDRESS}</span>
          {STORE_CITY}
        </address>
        <a
          href={MAPS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex min-h-12 items-center border-2 border-ink px-8 text-sm font-semibold uppercase tracking-widest hover:bg-ink hover:text-paper"
        >
          Cómo llegar
        </a>
      </footer>
    </main>
  )
}
