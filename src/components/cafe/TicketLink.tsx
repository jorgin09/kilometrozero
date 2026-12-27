import { actionClass } from './RowActions'
import { SectionIcon } from './SectionIcon'

export function TicketLink({ number }: { number: number }) {
  return (
    <a
      href={`/cafe/ticket/${number}`}
      target="_blank"
      rel="noopener"
      aria-label={`Ticket del pedido ${number}`}
      className={`${actionClass()} hover:bg-moss-dark hover:text-paper`}
    >
      <SectionIcon section="sales" />
      Ticket
    </a>
  )
}
