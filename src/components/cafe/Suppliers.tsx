'use client'

import { useState } from 'react'
import { money } from '@/lib/cafe/format'
import { deleteSupplier, saveSupplier } from '@/lib/cafe/inventory-actions'
import type { CafeSupplier } from '@/lib/cafe/types'
import { FIELD, PRIMARY_BUTTON, SECONDARY_BUTTON } from './styles'
import { useAction } from './useAction'

const LINK_BUTTON = 'min-h-11 text-sm underline disabled:opacity-50'

function SupplierForm({ supplier, onDone }: { supplier: CafeSupplier | null; onDone: () => void }) {
  const { pending, error, run } = useAction()
  const [name, setName] = useState(supplier?.name ?? '')
  const [phone, setPhone] = useState(supplier?.phone ?? '')
  const [note, setNote] = useState(supplier?.note ?? '')

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        run(() => saveSupplier(supplier?.id ?? null, { name, phone, note }), onDone)
      }}
      className="flex flex-wrap items-end gap-3 p-4"
    >
      <label className="min-w-44 flex-1 text-sm font-medium">
        Proveedor
        <input
          autoFocus
          required
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={`${FIELD} mt-1`}
        />
      </label>
      <label className="w-40 text-sm font-medium">
        Teléfono
        <input
          type="tel"
          maxLength={30}
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className={`${FIELD} mt-1`}
        />
      </label>
      <label className="min-w-44 flex-1 text-sm font-medium">
        Nota
        <input
          maxLength={200}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Qué vende, días de entrega"
          className={`${FIELD} mt-1`}
        />
      </label>
      <button disabled={pending} className={PRIMARY_BUTTON}>
        {pending ? 'Guardando...' : 'Guardar'}
      </button>
      <button type="button" onClick={onDone} className={SECONDARY_BUTTON}>
        Cancelar
      </button>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </form>
  )
}

function SupplierRow({ supplier: s, debt }: { supplier: CafeSupplier; debt: number }) {
  const { pending, error, run } = useAction()
  const [editing, setEditing] = useState(false)

  if (editing) {
    return (
      <li>
        <SupplierForm supplier={s} onDone={() => setEditing(false)} />
      </li>
    )
  }
  return (
    <li className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-x-6">
        <div className="min-w-44 flex-1">
          <p className="break-words font-semibold">{s.name}</p>
          <p className="break-words text-sm text-stone-600">
            {[s.phone, s.note].filter(Boolean).join(' · ')}
          </p>
        </div>
        {debt > 0 && <p className="font-semibold text-red-700">Por pagar {money(debt)}</p>}
        <div className="flex gap-4">
          <button onClick={() => setEditing(true)} className={LINK_BUTTON}>
            Editar
          </button>
          <button
            disabled={pending}
            onClick={() => {
              if (confirm(`¿Eliminar a ${s.name}?`)) run(() => deleteSupplier(s.id))
            }}
            className={`${LINK_BUTTON} text-red-700`}
          >
            Eliminar
          </button>
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </li>
  )
}

export function Suppliers({
  suppliers,
  debts,
}: {
  suppliers: CafeSupplier[]
  debts: Record<string, number>
}) {
  const [adding, setAdding] = useState(false)

  return (
    <>
      <div className="mt-4 flex justify-end">
        <button onClick={() => setAdding(true)} className={PRIMARY_BUTTON}>
          Nuevo proveedor
        </button>
      </div>
      {adding && (
        <div className="mt-4 border border-stone-300 bg-white">
          <SupplierForm supplier={null} onDone={() => setAdding(false)} />
        </div>
      )}
      {suppliers.length > 0 ? (
        <ul className="mt-4 divide-y divide-stone-200 border border-stone-300 bg-white">
          {suppliers.map((supplier) => (
            <SupplierRow key={supplier.id} supplier={supplier} debt={debts[supplier.id] ?? 0} />
          ))}
        </ul>
      ) : (
        !adding && (
          <p className="mt-4 border border-dashed border-stone-300 p-8 text-center text-stone-600">
            Todavía no hay proveedores.
          </p>
        )
      )}
    </>
  )
}
