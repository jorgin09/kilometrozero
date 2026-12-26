import { CashRegister } from '@/components/cafe/CashRegister'
import { getCashRegister, requireStaff } from '@/lib/cafe/dal'

export default async function CafeCajaPage() {
  const staff = await requireStaff()
  return <CashRegister {...await getCashRegister()} isOwner={staff.role === 'owner'} />
}
