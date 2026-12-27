import Link from 'next/link'
import { InventoryTabs } from '@/components/cafe/InventoryTabs'
import { RecipeEditor } from '@/components/cafe/RecipeEditor'
import { getMenu, requireOwner } from '@/lib/cafe/dal'
import { getIngredients, getRecipes } from '@/lib/cafe/inventory'

export default async function CafeRecipesPage() {
  await requireOwner()
  const [menu, ingredients, recipes] = await Promise.all([
    getMenu(),
    getIngredients(),
    getRecipes(),
  ])
  const missing =
    ingredients.length === 0
      ? { href: '/cafe/inventario', text: 'Primero agrega tus ingredientes' }
      : menu.products.length === 0
        ? { href: '/cafe/menu', text: 'Primero crea los productos del menú' }
        : null

  return (
    <>
      <InventoryTabs current="/cafe/inventario/recetas" />
      {missing ? (
        <p className="mt-6 border border-dashed border-stone-300 p-8 text-center">
          <Link href={missing.href} className="font-semibold underline">
            {missing.text}
          </Link>
        </p>
      ) : (
        <RecipeEditor menu={menu} ingredients={ingredients} recipes={recipes} />
      )}
    </>
  )
}
