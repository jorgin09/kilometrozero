import 'server-only'

import { createAdminClient } from '@/lib/supabase/admin'

export interface PublicMenu {
  categories: {
    id: string
    name: string
    products: { id: string; name: string; sizes: { id: string; name: string; price: number }[] }[]
  }[]
  extras: { id: string; name: string; price: number }[]
}

// Las tablas del café no se pueden leer sin iniciar sesión, así que se usa la
// clave de servicio y se devuelve solo lo que se puede mostrar al público.
export async function getPublicMenu(): Promise<PublicMenu> {
  const supabase = createAdminClient()

  const [categories, products, extras] = await Promise.all([
    supabase.from('cafe_categories').select('id, name').order('position').order('name'),
    supabase
      .from('cafe_products')
      .select('id, category_id, name, sizes:cafe_product_sizes(id, name, price, position)')
      .eq('available', true)
      .order('created_at') // mismo orden que en la pantalla de ventas
      .order('name'),
    supabase.from('cafe_extras').select('id, name, price').eq('available', true).order('name'),
  ])

  const error = categories.error ?? products.error ?? extras.error
  if (error) throw new Error(`No se pudo cargar el menú público: ${error.message}`)

  return {
    categories: categories
      .data!.map(({ id, name }) => ({
        id,
        name,
        products: products
          .data!.filter((p) => p.category_id === id && p.sizes.length > 0)
          .map((p) => ({
            id: p.id,
            name: p.name,
            sizes: p.sizes
              .sort((a, b) => a.position - b.position)
              .map((s) => ({ id: s.id, name: s.name, price: s.price })),
          })),
      }))
      .filter((category) => category.products.length > 0),
    extras: extras.data!.map(({ id, name, price }) => ({ id, name, price })),
  }
}
