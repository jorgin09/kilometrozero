'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { money } from '@/lib/cafe/format'
import { deleteSupplier, saveSupplier } from '@/lib/cafe/inventory-actions'
import type { CafeSupplier } from '@/lib/cafe/types'
import { ActionButton } from './RowActions'
import { FIELD, PRIMARY_BUTTON, SECONDARY_BUTTON } from './styles'
import { useAction } from './useAction'

function SupplierForm({ supplier, onDone }: { supplier: CafeSupplier | null; onDone: () => void }) {
  const { pending, error, run } = useAction()
  const [values, setValues] = useState({
    name: supplier?.name ?? '',
    contact: supplier?.contact ?? '',
    phone: supplier?.phone ?? '',
    tax_id: supplier?.tax_id ?? '',
    credit_days: supplier?.credit_days ? String(supplier.credit_days) : '',
    payment_info: supplier?.payment_info ?? '',
    note: supplier?.note ?? '',
  })
  const field = (name: keyof typeof values) => ({
    value: values[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setValues((all) => ({ ...all, [name]: e.target.value })),
    className: `${FIELD} mt-1`,
  })

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        run(
          () =>
            saveSupplier(supplier?.id ?? null, {
              ...values,
              credit_days: values.credit_days ? Number(values.credit_days) : null,
            }),
          onDone
        )
      }}
      className="space-y-3 p-4"
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1.5fr_1fr_1fr_1fr]">
        <label className="text-sm font-medium">
          Proveedor
          <input autoFocus required maxLength={80} {...field('name')} />
        </label>
        <label className="text-sm font-medium">
          Persona de contacto
          <input maxLength={80} placeholder="Opcional" {...field('contact')} />
        </label>
        <label className="text-sm font-medium">
          WhatsApp
          <input type="tel" maxLength={30} placeholder="Opcional" {...field('phone')} />
        </label>
        <label className="text-sm font-medium">
          NIT
          <input maxLength={20} placeholder="Opcional" {...field('tax_id')} />
        </label>
        <label className="text-sm font-medium">
          Días de crédito
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={365}
            step={1}
            placeholder="Sin crédito"
            {...field('credit_days')}
          />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">
          Datos para pagarle
          <textarea
            rows={3}
            maxLength={500}
            placeholder="Banco, tipo y número de cuenta, a nombre de quién"
            {...field('payment_info')}
          />
        </label>
        <label className="text-sm font-medium">
          Nota
          <textarea
            rows={3}
            maxLength={200}
            placeholder="Días de entrega, pedido mínimo"
            {...field('note')}
          />
        </label>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <button disabled={pending} className={PRIMARY_BUTTON}>
          {pending ? 'Guardando...' : 'Guardar'}
        </button>
        <button type="button" onClick={onDone} className={SECONDARY_BUTTON}>
          Cancelar
        </button>
      </div>
    </form>
  )
}

// Datos del proveedor en su ficha, con edición
export function SupplierDetails({ supplier: s }: { supplier: CafeSupplier }) {
  const { pending, error, run } = useAction()
  const [editing, setEditing] = useState(false)
  const router = useRouter()

  if (editing) {
    return (
      <div className="border border-stone-300 bg-white">
        <SupplierForm supplier={s} onDone={() => setEditing(false)} />
      </div>
    )
  }
  const details = [
    { label: 'Contacto', value: s.contact },
    { label: 'WhatsApp', value: s.phone },
    { label: 'NIT', value: s.tax_id },
    {
      label: 'Crédito',
      value: s.credit_days
        ? `${s.credit_days} ${s.credit_days === 1 ? 'día' : 'días'}`
        : 'Sin plazo definido',
    },
    { label: 'Datos para pagarle', value: s.payment_info },
    { label: 'Nota', value: s.note },
  ].filter((d) => d.value)
  return (
    <section aria-label="Datos del proveedor" className="border border-stone-300 bg-white p-4">
      <dl className="flex flex-wrap gap-x-10 gap-y-3">
        {details.map((d) => (
          <div key={d.label}>
            <dt className="text-sm text-stone-600">{d.label}</dt>
            <dd className="whitespace-pre-line break-words font-medium">{d.value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 flex gap-1">
        <ActionButton icon="edit" onClick={() => setEditing(true)}>
          Editar datos
        </ActionButton>
        <ActionButton
          icon="delete"
          danger
          disabled={pending}
          onClick={() => {
            if (confirm(`¿Eliminar a ${s.name}?`)) {
              run(
                () => deleteSupplier(s.id),
                () => router.replace('/cafe/inventario/proveedores')
              )
            }
          }}
        >
          Eliminar
        </ActionButton>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </section>
  )
}

export function Suppliers({
  suppliers,
}: {
  suppliers: (CafeSupplier & { debt: number; due: string | null; sells: string[] })[]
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
          {suppliers.map((s) => (
            <li key={s.id}>
              <Link
                href={`/cafe/inventario/proveedores/${s.id}`}
                className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 p-4 hover:bg-stone-50"
              >
                <span className="min-w-44 flex-1 break-words">
                  <span className="font-semibold underline">{s.name}</span>
                  <span className="block text-sm text-stone-600">
                    {[s.phone, s.sells.join(', ') || s.note].filter(Boolean).join(' · ')}
                  </span>
                </span>
                {s.debt > 0 && (
                  <span className="text-right font-semibold text-red-700">
                    Por pagar {money(s.debt)}
                    {s.due && <span className="block text-sm font-medium">{s.due}</span>}
                  </span>
                )}
              </Link>
            </li>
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
