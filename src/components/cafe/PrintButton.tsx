'use client'

import { useEffect } from 'react'
import { PRIMARY_BUTTON } from './styles'

// Abre el diálogo de impresión al cargar; el botón sirve para repetirlo
export function PrintButton() {
  useEffect(() => {
    const timer = setTimeout(() => window.print(), 300)
    return () => clearTimeout(timer)
  }, [])

  return (
    <button onClick={() => window.print()} className={PRIMARY_BUTTON}>
      Imprimir
    </button>
  )
}
