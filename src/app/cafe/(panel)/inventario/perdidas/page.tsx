import { InventoryTabs } from '@/components/cafe/InventoryTabs'
import { Losses } from '@/components/cafe/Losses'
import { SectionTitle } from '@/components/cafe/SectionIcon'
import { getMenu } from '@/lib/cafe/dal'
import { getLossBoard } from '@/lib/cafe/inventory'

// Es la única pantalla del inventario que también usa el barista
export default async function CafeLossesPage({
  searchParams,
}: {
  searchParams: Promise<{ ingrediente?: string | string[] }>
}) {
  const [menu, { isOwner, ingredients, losses }, { ingrediente }] = await Promise.all([
    getMenu(),
    getLossBoard(),
    searchParams,
  ])
  return (
    <>
      {isOwner ? (
        <InventoryTabs current="/cafe/inventario/perdidas" />
      ) : (
        <SectionTitle section="losses">Pérdidas</SectionTitle>
      )}
      <Losses
        menu={menu}
        ingredients={ingredients}
        losses={losses}
        isOwner={isOwner}
        initialIngredient={ingredients.find((i) => i.id === ingrediente)?.id ?? null}
      />
    </>
  )
}
