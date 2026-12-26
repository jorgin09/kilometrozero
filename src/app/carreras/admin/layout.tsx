import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Administrar carreras · KM0',
  robots: { index: false },
}

// Cada página comprueba el acceso con requireRaceOwner (lib/races/dal.ts)
export default function RacesAdminLayout({ children }: { children: React.ReactNode }) {
  return children
}
