import { MenuEditor } from '@/components/cafe/MenuEditor'
import { getMenu, requireOwner } from '@/lib/cafe/dal'

export default async function CafeMenuPage() {
  await requireOwner()
  return <MenuEditor menu={await getMenu()} />
}
