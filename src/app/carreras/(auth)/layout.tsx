import { redirect } from 'next/navigation'
import { getRunner } from '@/lib/races/dal'

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getRunner()) redirect('/carreras/mis-carreras')
  return <div className="mx-auto w-full max-w-sm py-6">{children}</div>
}
