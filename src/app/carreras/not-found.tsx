import Link from 'next/link'
import { TITLE } from '@/components/cafe/styles'

export default function RaceNotFound() {
  return (
    <div className="py-16 text-center">
      <h1 className={TITLE}>No encontramos esta página</h1>
      <Link href="/carreras" className="mt-4 inline-flex min-h-11 items-center underline">
        Ver todas las carreras
      </Link>
    </div>
  )
}
