import type { Metadata } from 'next'
import Image from 'next/image'
import { CafeNav } from '@/components/cafe/CafeNav'
import { signOut } from '@/lib/cafe/actions'
import { requireStaff } from '@/lib/cafe/dal'

export const metadata: Metadata = {
  title: 'Café KM0',
  robots: { index: false },
}

export default async function CafeLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireStaff()

  return (
    <>
      <header className="sticky top-0 z-30 bg-ink text-paper">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-x-6 px-4 md:h-16 md:gap-x-3 lg:gap-x-6 md:flex-nowrap">
          <span className="flex shrink-0 items-center gap-2 py-2">
            <Image
              src="/logo-km0-final.png"
              alt="KM0 Adventure"
              width={803}
              height={423}
              priority
              className="h-10 w-auto brightness-0 invert"
            />
            <span className="text-base font-extrabold uppercase tracking-wide">Café</span>
          </span>
          <CafeNav isOwner={staff.role === 'owner'} />
          <div className="ml-auto flex items-center gap-4 text-sm">
            <span className="max-w-32 truncate text-paper/70 md:hidden lg:inline">{staff.name}</span>
            <form action={signOut}>
              <button className="min-h-11 font-semibold hover:underline">Salir</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-4">{children}</main>
    </>
  )
}
