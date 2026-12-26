import { EventForm } from '@/components/races/EventForm'
import { getEventForOwner } from '@/lib/races/dal'

export default async function EditRacePage({ params }: { params: Promise<{ id: string }> }) {
  return <EventForm event={await getEventForOwner((await params).id)} />
}
