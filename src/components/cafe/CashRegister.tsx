'use client'

import { useState, useTransition } from 'react'
import { addMovement, closeShift, openShift } from '@/lib/cafe/actions'
import { formatDateTime, formatTime, money, MOVEMENT_LABELS, sumMoney } from '@/lib/cafe/format'
import type { ActionResult, CafeShift, MovementKind } from '@/lib/cafe/types'
import { SectionTitle } from './SectionIcon'
import { FIELD, PRIMARY_BUTTON } from './styles'

const PANEL = 'border border-stone-300 bg-white p-4'

function useSubmit() {
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function submit(action: () => Promise<ActionResult>, onSuccess?: () => void) {
    startTransition(async () => {
      try {
        const result = await action()
        setError(result.ok ? null : result.error)
        if (result.ok) onSuccess?.()
      } catch {
        setError('No hubo respuesta. Revisa la pantalla antes de intentarlo de nuevo.')
      }
    })
  }

  return { pending, error, submit }
}

function MoneyInput({
  label,
  value,
  onChange,
  min = '0',
}: {
  label: string
  value: string
  onChange: (value: string) => void
  min?: string
}) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <input
        type="number"
        inputMode="decimal"
        min={min}
        step="0.01"
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${FIELD} mt-1`}
      />
    </label>
  )
}

function ErrorText({ children }: { children: string | null }) {
  if (!children) return null
  return (
    <p role="alert" className="text-sm text-red-700">
      {children}
    </p>
  )
}

function OpenForm() {
  const { pending, error, submit } = useSubmit()
  const [cash, setCash] = useState('')

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit(() => openShift(Number(cash)))
      }}
      className={`${PANEL} max-w-md space-y-4`}
    >
      <div>
        <h2 className="text-lg font-bold">La caja está cerrada</h2>
        <p className="text-sm text-stone-600">
          Cuenta el efectivo inicial y ábrela para poder vender.
        </p>
      </div>
      <MoneyInput label="Efectivo inicial (Q)" value={cash} onChange={setCash} />
      <ErrorText>{error}</ErrorText>
      <button disabled={pending} className={`${PRIMARY_BUTTON} w-full`}>
        {pending ? 'Abriendo...' : 'Abrir caja'}
      </button>
    </form>
  )
}

function MovementForm({ shiftId }: { shiftId: string }) {
  const { pending, error, submit } = useSubmit()
  const [kind, setKind] = useState<MovementKind>('expense')
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit(
          () => addMovement(shiftId, { kind, amount: Number(amount), description }),
          () => {
            setAmount('')
            setDescription('')
          }
        )
      }}
      className={`${PANEL} space-y-4`}
    >
      <h2 className="text-lg font-bold">Registrar movimiento</h2>
      <div role="group" aria-label="Tipo de movimiento" className="grid grid-cols-3 gap-2">
        {(Object.keys(MOVEMENT_LABELS) as MovementKind[]).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={kind === k}
            onClick={() => setKind(k)}
            className={`min-h-11 border px-1 text-sm font-medium ${
              kind === k
                ? 'border-moss-dark bg-moss-dark text-paper'
                : 'border-stone-300 bg-white hover:border-ink'
            }`}
          >
            {MOVEMENT_LABELS[k]}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-[1fr_2fr] gap-2">
        <MoneyInput label="Monto (Q)" value={amount} onChange={setAmount} min="0.01" />
        <label className="block text-sm font-medium">
          Motivo
          <input
            required
            maxLength={200}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Compra de leche"
            className={`${FIELD} mt-1`}
          />
        </label>
      </div>
      <ErrorText>{error}</ErrorText>
      <button disabled={pending} className={PRIMARY_BUTTON}>
        {pending ? 'Guardando...' : 'Registrar'}
      </button>
    </form>
  )
}

function CloseForm({ shiftId }: { shiftId: string }) {
  const { pending, error, submit } = useSubmit()
  const [cash, setCash] = useState('')
  const [note, setNote] = useState('')

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const question = `¿Cerrar la caja con ${money(Number(cash))} contados? No se puede deshacer.`
        if (!confirm(question)) return
        submit(() => closeShift(shiftId, { countedCash: Number(cash), note }))
      }}
      className={`${PANEL} space-y-4`}
    >
      <div>
        <h2 className="text-lg font-bold">Cerrar caja</h2>
        <p className="text-sm text-stone-600">
          Cuenta todo el efectivo. Al cerrar verás si sobra o falta.
        </p>
      </div>
      <MoneyInput label="Efectivo contado (Q)" value={cash} onChange={setCash} />
      <label className="block text-sm font-medium">
        Nota (opcional)
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={300}
          className={`${FIELD} mt-1`}
        />
      </label>
      <ErrorText>{error}</ErrorText>
      <button disabled={pending} className={`${PRIMARY_BUTTON} w-full`}>
        {pending ? 'Cerrando...' : 'Cerrar caja'}
      </button>
    </form>
  )
}

function Movements({ shift }: { shift: CafeShift }) {
  return (
    <ul className="divide-y divide-stone-200 text-sm">
      {shift.movements.map((m) => (
        <li key={m.id} className="flex justify-between gap-4 py-2">
          <div className="min-w-0">
            <p className="break-words font-medium">{m.description}</p>
            <p className="text-stone-600">
              {MOVEMENT_LABELS[m.kind]} · {formatTime(m.created_at)} · {m.created_by_name}
            </p>
          </div>
          <p className="shrink-0 font-semibold">
            {m.kind === 'deposit' ? '+' : '−'}
            {money(m.amount)}
          </p>
        </li>
      ))}
    </ul>
  )
}

function ClosedShift({ shift }: { shift: CafeShift }) {
  const difference = sumMoney([shift.counted_cash ?? 0, -(shift.expected_cash ?? 0)])
  let result = 'Cuadra'
  let color = 'text-green-800'
  if (difference > 0) {
    result = `Sobran ${money(difference)}`
    color = 'text-amber-800'
  } else if (difference < 0) {
    result = `Faltan ${money(-difference)}`
    color = 'text-red-700'
  }

  return (
    <li className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 text-sm">
        <div>
          <p className="text-base font-bold">{shift.closed_at && formatDateTime(shift.closed_at)}</p>
          <p className="text-stone-600">
            Abrió {shift.opened_by_name} · Cerró {shift.closed_by_name}
          </p>
          {shift.note && <p className="mt-1 break-words">{shift.note}</p>}
        </div>
        <div className="flex gap-6">
          <p>
            <span className="block text-stone-600">Esperado</span>
            {money(shift.expected_cash ?? 0)}
          </p>
          <p>
            <span className="block text-stone-600">Contado</span>
            {money(shift.counted_cash ?? 0)}
          </p>
          <p className={`min-w-28 self-center text-right text-base font-bold ${color}`}>{result}</p>
        </div>
      </div>
      {shift.movements.length > 0 && (
        <details className="mt-2 text-sm">
          <summary className="flex min-h-11 cursor-pointer items-center underline">
            Ver movimientos ({shift.movements.length})
          </summary>
          <Movements shift={shift} />
        </details>
      )}
    </li>
  )
}

export function CashRegister({
  open,
  closed,
  expectedCash,
  isOwner,
}: {
  open: CafeShift | null
  closed: CafeShift[]
  expectedCash: number | null
  isOwner: boolean
}) {
  return (
    <div className="space-y-8">
      <div>
        <SectionTitle section="register">Caja</SectionTitle>
        {open ? (
          <div className="mt-4 grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_300px] lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-6">
            <div className="space-y-4">
              <dl className={`grid gap-3 ${expectedCash === null ? '' : 'grid-cols-2'}`}>
                <div className={PANEL}>
                  <dt className="text-sm text-stone-600">Efectivo inicial</dt>
                  <dd className="mt-1 text-2xl font-bold">{money(open.opening_cash)}</dd>
                  <dd className="text-sm text-stone-600">
                    {open.opened_by_name} · {formatDateTime(open.opened_at)}
                  </dd>
                </div>
                {expectedCash !== null && (
                  <div className="bg-ink p-4 text-paper">
                    <dt className="text-sm text-paper/70">Debería haber ahora</dt>
                    <dd className="mt-1 text-2xl font-bold">{money(expectedCash)}</dd>
                    <dd className="text-sm text-paper/70">El barista no ve este dato</dd>
                  </div>
                )}
              </dl>
              <MovementForm shiftId={open.id} />
              <section className={PANEL}>
                <h2 className="text-lg font-bold">Movimientos</h2>
                {open.movements.length === 0 ? (
                  <p className="mt-1 text-sm text-stone-600">Sin gastos ni retiros en este turno.</p>
                ) : (
                  <Movements shift={open} />
                )}
              </section>
            </div>
            <CloseForm shiftId={open.id} />
          </div>
        ) : (
          <div className="mt-4">
            <OpenForm />
          </div>
        )}
      </div>

      {closed.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-bold">
            {isOwner ? 'Últimos cierres' : 'Cierres de hoy'}
          </h2>
          <ul className="divide-y divide-stone-200 border border-stone-300 bg-white">
            {closed.map((shift) => (
              <ClosedShift key={shift.id} shift={shift} />
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
