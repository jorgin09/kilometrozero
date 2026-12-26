import { EventForm } from '@/components/races/EventForm'
import { requireRaceOwner } from '@/lib/races/dal'

export default async function NewRacePage() {
  await requireRaceOwner()
  return <EventForm event={null} />
}
