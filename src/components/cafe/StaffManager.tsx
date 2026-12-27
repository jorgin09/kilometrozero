'use client'

import { useState, useTransition } from 'react'
import { addStaff, resetStaffPassword, updateStaff } from '@/lib/cafe/staff-actions'
import type { CafeRole, CafeStaffMember } from '@/lib/cafe/types'
import { RowActions, type RowAction } from './RowActions'
import { SectionTitle } from './SectionIcon'
import { FIELD, PRIMARY_BUTTON } from './styles'

const ROLE_LABELS: Record<CafeRole, string> = { barista: 'Barista', owner: 'Dueño' }
const LINK_BUTTON = 'min-h-11 text-sm underline disabled:opacity-50'

type Notice = { text: string; password: string | null }

function StaffRow({
  member,
  isSelf,
  onNotice,
}: {
  member: CafeStaffMember
  isSelf: boolean
  onNotice: (notice: Notice | null) => void
}) {
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const otherRole: CafeRole = member.role === 'owner' ? 'barista' : 'owner'

  function save(values: Partial<{ name: string; role: CafeRole; active: boolean }>) {
    startTransition(async () => {
      try {
        const { name, role, active } = member
        const result = await updateStaff(member.user_id, { name, role, active, ...values })
        setError(result.ok ? null : result.error)
      } catch {
        setError('No hay conexión. Intenta de nuevo.')
      }
    })
  }

  function resetPassword() {
    if (!confirm(`¿Crear una contraseña nueva para ${member.name}? La actual dejará de servir.`)) {
      return
    }
    onNotice(null)
    startTransition(async () => {
      try {
        const result = await resetStaffPassword(member.user_id)
        setError(result.ok ? null : result.error)
        if (result.ok) {
          onNotice({ text: `Contraseña nueva de ${member.name}`, password: result.data })
        }
      } catch {
        setError('No hubo respuesta. Vuelve a crear la contraseña.')
      }
    })
  }

  return (
    <li className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <p className="font-semibold">
            {member.name}
            {isSelf && <span className="font-normal text-stone-600"> (tú)</span>}
            {!member.active && <span className="font-normal text-red-700"> · Sin acceso</span>}
          </p>
          <p className="break-all text-sm text-stone-600">
            {ROLE_LABELS[member.role]} · {member.email}
          </p>
        </div>
        <RowActions
          name={member.name}
          disabled={pending}
          actions={[
            {
              label: 'Renombrar',
              icon: 'edit',
              onSelect: () => {
                const name = prompt('Nombre', member.name)
                if (name !== null) save({ name })
              },
            },
            { label: 'Contraseña', icon: 'password', onSelect: resetPassword },
            ...(isSelf
              ? []
              : ([
                  {
                    label: `Hacer ${ROLE_LABELS[otherRole].toLowerCase()}`,
                    icon: 'role',
                    onSelect: () => {
                      if (
                        confirm(
                          `¿Cambiar a ${member.name} a ${ROLE_LABELS[otherRole].toLowerCase()}?`
                        )
                      ) {
                        save({ role: otherRole })
                      }
                    },
                  },
                  {
                    label: member.active ? 'Quitar acceso' : 'Devolver acceso',
                    icon: member.active ? 'block' : 'unblock',
                    danger: member.active,
                    onSelect: () => {
                      if (!member.active || confirm(`¿Quitar el acceso a ${member.name}?`)) {
                        save({ active: !member.active })
                      }
                    },
                  },
                ] satisfies RowAction[])),
          ]}
        />
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </li>
  )
}

function AddForm({ onNotice }: { onNotice: (notice: Notice | null) => void }) {
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<CafeRole>('barista')

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onNotice(null)
        startTransition(async () => {
          try {
            const result = await addStaff({ name, email, role })
            setError(result.ok ? null : result.error)
            if (!result.ok) return
            onNotice(
              result.data
                ? { text: `Contraseña de ${name.trim()}`, password: result.data }
                : {
                    text: `${name.trim()} ya tenía cuenta: entra con su contraseña de siempre.`,
                    password: null,
                  }
            )
            setName('')
            setEmail('')
            setRole('barista')
          } catch {
            setError('No hubo respuesta. Revisa la lista antes de intentarlo de nuevo.')
          }
        })
      }}
      className="space-y-4 border border-stone-300 bg-white p-4"
    >
      <h2 className="text-lg font-bold">Agregar persona</h2>
      <label className="block text-sm font-medium">
        Nombre
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={`${FIELD} mt-1`}
        />
      </label>
      <label className="block text-sm font-medium">
        Correo
        <input
          type="email"
          required
          autoComplete="off"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={`${FIELD} mt-1`}
        />
      </label>
      <label className="block text-sm font-medium">
        Rol
        <select
          value={role}
          onChange={(e) => setRole(e.target.value as CafeRole)}
          className={`${FIELD} mt-1`}
        >
          <option value="barista">Barista</option>
          <option value="owner">Dueño</option>
        </select>
        <span className="mt-1 block font-normal text-stone-600">
          {role === 'owner' ? 'Acceso completo.' : 'Vende, prepara pedidos y maneja la caja.'}
        </span>
      </label>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <button disabled={pending} className={`${PRIMARY_BUTTON} w-full`}>
        {pending ? 'Agregando...' : 'Agregar'}
      </button>
    </form>
  )
}

export function StaffManager({ staff, selfId }: { staff: CafeStaffMember[]; selfId: string }) {
  const [notice, setNotice] = useState<Notice | null>(null)

  return (
    <div>
      <SectionTitle section="staff">Personal</SectionTitle>

      {notice && (
        <div role="status" className="mt-4 border border-moss-dark bg-white p-4">
          <p className="font-semibold">{notice.text}</p>
          {notice.password && (
            <>
              <p className="my-2 select-all break-all font-mono text-xl">{notice.password}</p>
              <p className="text-sm text-stone-600">
                Anótala y entrégala ahora: no se volverá a mostrar.
              </p>
            </>
          )}
          <button onClick={() => setNotice(null)} className={LINK_BUTTON}>
            Listo
          </button>
        </div>
      )}

      <div className="mt-4 grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_300px] lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-6">
        <ul className="divide-y divide-stone-200 border border-stone-300 bg-white">
          {staff.map((member) => (
            <StaffRow
              key={member.user_id}
              member={member}
              isSelf={member.user_id === selfId}
              onNotice={setNotice}
            />
          ))}
        </ul>
        <AddForm onNotice={setNotice} />
      </div>
    </div>
  )
}
