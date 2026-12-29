# Kilómetro Zero

E-commerce de equipo de trail running construido con Next.js (App Router),
Supabase (base de datos, auth, storage) y Stripe (pagos).

## 1. Requisitos

- Node.js 18+
- Una cuenta de [Supabase](https://supabase.com) (plan gratuito es suficiente para empezar)
- Una cuenta de [Stripe](https://stripe.com) (modo test)

## 2. Configurar Supabase

1. Crea un proyecto nuevo en [supabase.com](https://supabase.com).
2. Ve a **SQL Editor** y ejecuta todo el contenido de `schema.sql` (crea las
   tablas, políticas de RLS, y algunos productos de ejemplo).
3. Ve a **Settings -> API** y copia:
   - `Project URL` -> `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public key` -> `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role key` -> `SUPABASE_SERVICE_ROLE_KEY` (¡nunca la expongas al frontend!)

## 3. Configurar Stripe

1. Crea una cuenta en [stripe.com](https://stripe.com) (o usa el modo test de una existente).
2. Ve a **Developers -> API keys** y copia la `Secret key` -> `STRIPE_SECRET_KEY`.
3. Para probar el webhook en local, instala el [Stripe CLI](https://docs.stripe.com/stripe-cli)
   y corre:
   ```bash
   stripe listen --forward-to localhost:3000/api/webhooks/stripe
   ```
   Esto te da un `whsec_...` que va en `STRIPE_WEBHOOK_SECRET`.

## 4. Variables de entorno

Copia `.env.local.example` a `.env.local` y llena los valores:

```bash
cp .env.local.example .env.local
```

## 5. Instalar y correr

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000).

## 6. Probar el flujo completo

1. Ve a `/productos` — deberías ver la "Camiseta Trail Pro" de ejemplo (del `schema.sql`).
2. Entra a la ficha de producto, elige talla/color y agrégala al carrito.
3. Abre el carrito y dale a "Ir a pagar" — te redirige a Stripe Checkout.
4. Usa una [tarjeta de prueba de Stripe](https://docs.stripe.com/testing#cards),
   por ejemplo `4242 4242 4242 4242`, cualquier fecha futura y CVC.
5. Si tienes `stripe listen` corriendo, verás en la terminal cómo el webhook
   crea la orden y descuenta inventario en Supabase.

## 7. Café (administración)

Punto de venta, pedidos, caja, ventas, reportes y menú del café, en `/cafe`. Tiene login
propio y no depende de `COMING_SOON`.

1. En Supabase, ve a **SQL Editor** y ejecuta todo el contenido de estos archivos, en
   este orden: `schema-cafe.sql`, `schema-cafe-caja.sql`, `schema-cafe-descuentos.sql`,
   `schema-cafe-inventario.sql`, `schema-cafe-compras.sql`, `schema-cafe-perdidas.sql` y
   `schema-cafe-proveedores.sql` (una sola vez cada uno; no modifican las tablas de la tienda).
2. Crea el acceso del dueño. El script muestra su contraseña una sola vez:
   ```bash
   node --env-file=.env.local scripts/cafe-add-staff.mjs correo@ejemplo.com "Nombre" dueño
   ```
3. Entra a `/cafe` y crea el menú: primero una categoría, después los productos.
4. Abre la caja en `/cafe/caja`. Sin caja abierta no se puede vender.
5. Agrega a los baristas en `/cafe/personal`.
6. El menú público está en `/menu` y se actualiza al editar el del café. Imprime su código
   QR para las mesas desde **Menú → Imprimir QR**.
7. Los descuentos y cortesías se crean en `/cafe/menu`. Cada uno indica si lo pueden usar los
   baristas.
8. En `/cafe/reportes`, **Descargar Excel** baja ventas, productos, cierres y movimientos de
   caja del periodo.
9. En `/cafe/inventario` están las existencias, recetas, compras y proveedores. Cada venta
   descuenta los ingredientes de su receta; lo que no tiene receta no descuenta nada.
10. En `/cafe/inventario/perdidas` se registra lo que se arruina. Un producto descuenta toda su
    receta. El costo aparece en los reportes y solo el dueño lo ve.
11. La ficha de cada proveedor muestra lo que se le debe, sus precios de los últimos 12 meses y
    arma el pedido para enviarlo por WhatsApp.

| | Dueño | Barista |
|---|---|---|
| Vender y avanzar pedidos | Sí | Sí |
| Abrir y cerrar caja, registrar gastos | Sí | Sí |
| Ver el efectivo esperado antes de cerrar | Sí | No |
| Editar menú y precios | Sí | No |
| Administrar al personal | Sí | No |
| Registrar pérdidas | Sí | Sí |
| Ver el costo de las pérdidas y anularlas | Sí | No |
| Inventario, recetas, compras y proveedores | Sí | No |
| Ver ventas y reportes, anular pedidos | Sí | No |

El ticket se adapta a papel de 58 mm, 80 mm u hoja normal: elige el tamaño del papel en el
diálogo de impresión. Es un comprobante interno, no una factura (FEL).

## 8. Carreras virtuales

Inscripciones con pago por transferencia, en `/carreras`. Las administra el dueño del café en
`/carreras/admin`, con su misma cuenta. No depende de `COMING_SOON`.

1. En **SQL Editor**, ejecuta todo el contenido de `schema-carreras.sql` (una sola vez, después
   de `schema-cafe.sql`). También crea el espacio privado `race-receipts` para las boletas.
2. En `/carreras/admin`, guarda los datos de pago. Sin ellos no se puede publicar una carrera.
3. Crea la carrera como borrador, revísala y publícala.
4. Los corredores se inscriben y suben su boleta. Al confirmar el pago se asigna el dorsal.

No se envían correos: el corredor ve los cambios en **Mis carreras**. Si olvida su contraseña,
el dueño le crea una nueva desde la lista de inscripciones.

## 9. Carrera virtual KM0 Adventure

Página independiente en `/carreravirtual` (archivos en `public/carreravirtual`). No depende de
`COMING_SOON` ni usa las tablas de `/carreras`: guarda sus datos en Firebase.

Para abrir inscripciones:

1. Crea el proyecto de Firebase con los permisos del paquete `km0-firebase` y pasa sus pruebas.
2. Copia los valores de la app web en `public/carreravirtual/firebase-web.json`. Son públicos; los
   permisos de Firestore protegen los datos.
3. Agrega `kilometrozero.com.gt` a los dominios autorizados de Firebase Authentication.
4. En `public/carreravirtual/privacidad.html`, reemplaza `TU-CORREO` y `NOMBRE-DEL-RESPONSABLE`.

## Estructura del proyecto

```
src/
  app/
    (shop)/productos/          Catálogo y ficha de producto
    api/checkout/               Crea la sesión de Stripe Checkout
    api/webhooks/stripe/        Confirma el pago y crea la orden
    checkout/exito/             Página de confirmación
  components/
    product/                    ProductCard, CatalogFilters, ProductVariantSelector
    cart/                       CartDrawer
    layout/                     Header, Footer
  hooks/
    useCart.ts                  Lógica del carrito (Supabase)
  lib/
    api.ts                      Queries a Supabase (productos, categorías)
    stripe.ts                   Cliente de Stripe
    supabase/                   Clientes de Supabase (server/client)
    types.ts                    Tipos compartidos
schema-carreras.sql             Carreras virtuales: eventos, inscripciones y pagos
schema-cafe.sql                 Tablas, permisos y funciones del café
schema-cafe-caja.sql            Caja y reportes del café
schema-cafe-descuentos.sql      Descuentos y cortesías del café
schema-cafe-inventario.sql      Inventario y recetas del café
schema-cafe-compras.sql         Proveedores y compras del café
schema-cafe-perdidas.sql        Pérdidas del café
schema-cafe-proveedores.sql     Datos de pago y crédito de los proveedores
schema.sql                      Esquema de base de datos + RLS + datos de ejemplo
```

## Próximos pasos sugeridos

- Autenticación de usuarios con Supabase Auth (login, registro, historial de órdenes)
- Panel de administración para gestionar productos e inventario
- Reseñas de producto
- Envío de correo de confirmación tras la compra (ej. con Resend)
