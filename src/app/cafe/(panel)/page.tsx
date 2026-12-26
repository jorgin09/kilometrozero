import { PointOfSale } from '@/components/cafe/PointOfSale'
import { getMenu, isRegisterOpen, requireStaff } from '@/lib/cafe/dal'

export default async function CafePage() {
  const staff = await requireStaff()
  const [menu, registerOpen] = await Promise.all([getMenu(), isRegisterOpen()])

  return (
    <PointOfSale menu={menu} registerOpen={registerOpen} isOwner={staff.role === 'owner'} />
  )
}
