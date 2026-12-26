import { StaffManager } from '@/components/cafe/StaffManager'
import { getStaffList, requireOwner } from '@/lib/cafe/dal'

export default async function CafePersonalPage() {
  const owner = await requireOwner()
  return <StaffManager staff={await getStaffList()} selfId={owner.user_id} />
}
