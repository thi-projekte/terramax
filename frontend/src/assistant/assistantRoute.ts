import type { RouteAnsicht, RouteHalt } from '../tour/route'

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object'
    ? value as Record<string, unknown>
    : {}
}

function coordinate(value: unknown, limit: number): number | null {
  return typeof value === 'number'
    && Number.isFinite(value)
    && Math.abs(value) <= limit
    ? value
    : null
}

function stop(value: unknown, isPlan: boolean): RouteHalt | null {
  const row = record(value)
  const customer = isPlan ? record(row.customer) : row
  const position = isPlan ? record(customer.position) : customer

  const id = isPlan ? customer.id : customer.customerId

  if (typeof id !== 'string' && typeof id !== 'number') {
    return null
  }

  return {
    kundeId: String(id),
    name: typeof customer.name === 'string' ? customer.name : 'Unbekannter Kunde',
    ort: typeof (customer.location ?? customer.region ?? customer.city) === 'string'
      ? String(customer.location ?? customer.region ?? customer.city)
      : null,
    latitude: coordinate(position.latitude, 90),
    longitude: coordinate(position.longitude, 180),
    status: 'OFFEN',
  }
}

export function assistantRoute(
  action: string,
  data: Record<string, unknown>,
): RouteAnsicht | null {
  let rows: unknown
  let titel: string

  switch (action) {
    case 'plan_tour': {
      const plan = record(data.plan)
      rows = plan.visits
      titel = `Tourenvorschlag ${typeof plan.date === 'string' ? plan.date : ''}`
      break
    }

    case 'tour_details':
      if (data.status !== 'planned' && data.status !== 'in_progress') {
        return null
      }

      rows = Array.isArray(data.customers)
        ? data.customers.filter((row) => record(row).status === 'OFFEN')
        : []
      titel = 'Offene Halte der Besuchstour'
      break

    case 'next_visit':
      rows = data.remaining
      titel = 'Verbleibende Kundenbesuche'
      break

    case 'preview_cancellation':
      rows = data.remaining
      titel = 'Tourenvorschlag nach Kundenabsage'
      break

    default:
      return null
  }

  if (!Array.isArray(rows)) return null

  const halte = [...rows]
    .sort((a, b) =>
      Number(record(a).position ?? 0)
      - Number(record(b).position ?? 0),
    )
    .map((row) => stop(row, action === 'plan_tour'))
    .filter((halt): halt is RouteHalt => halt !== null)

  if (!halte.some((halt) =>
    halt.latitude !== null && halt.longitude !== null,
  )) {
    return null
  }

  return {
    art: 'entwurf',
    titel,
    halte,
  }
}
