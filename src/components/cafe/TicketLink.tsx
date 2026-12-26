export function TicketLink({ number }: { number: number }) {
  return (
    <a
      href={`/cafe/ticket/${number}`}
      target="_blank"
      rel="noopener"
      aria-label={`Ticket del pedido ${number}`}
      className="inline-flex min-h-11 items-center text-sm underline"
    >
      Ticket
    </a>
  )
}
