import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'

const COMING_SOON_PATH = '/proximamente'
const CAFE_LOGIN_PATH = '/cafe/login'

// Renueva la sesión del personal del café y manda al login a quien no la tenga.
// Los permisos reales se comprueban en lib/cafe/dal.ts y en la base de datos.
async function cafeProxy(request: NextRequest) {
  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet) => {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user && request.nextUrl.pathname !== CAFE_LOGIN_PATH) {
    const redirect = NextResponse.redirect(new URL(CAFE_LOGIN_PATH, request.url))
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie))
    return redirect
  }

  return response
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname

  // El café tiene su propio login, así que no pasa por "Próximamente".
  if (pathname === '/cafe' || pathname.startsWith('/cafe/')) {
    return cafeProxy(request)
  }

  if (pathname === '/tienda' || pathname.startsWith('/tienda/')) {
    const destination = request.nextUrl.clone()
    destination.pathname = pathname.slice('/tienda'.length) || '/'
    return NextResponse.rewrite(destination)
  }

  // Menú público del café (el código QR de las mesas apunta aquí)
  if (pathname === '/menu') {
    return NextResponse.next()
  }

  if (process.env.COMING_SOON === 'false') {
    return NextResponse.next()
  }

  if (pathname === COMING_SOON_PATH) {
    return NextResponse.next()
  }

  return NextResponse.rewrite(new URL(COMING_SOON_PATH, request.url))
}

export const config = {
  matcher: [
    // Skip api routes, Next internals, and any request for a static file
    // (favicon.ico, /logo-km0.png, /icon.png, etc.) — only gate real pages.
    '/((?!api|_next/static|_next/image|.*\\..*).*)',
  ],
}
