'use client'

import { useEffect } from 'react'
import { PRIMARY_BUTTON } from './styles'

// Con auto, abre el diálogo de impresión al cargar; el botón sirve para repetirlo
export function PrintButton({ auto = true }: { auto?: boolean }) {
  useEffect(() => {
    if (!auto) return
    const timer = setTimeout(() => window.print(), 300)
    return () => clearTimeout(timer)
  }, [auto])

  return (
    <button onClick={() => window.print()} className={PRIMARY_BUTTON}>
      Imprimir
    </button>
  )
}
