import { OrderBoard } from '@/components/cafe/OrderBoard'
import { getBoard, requireStaff } from '@/lib/cafe/dal'

export default async function CafePedidosPage() {
  const staff = await requireStaff()
  const { open, delivered } = await getBoard()
  return <OrderBoard open={open} delivered={delivered} isOwner={staff.role === 'owner'} />
}
