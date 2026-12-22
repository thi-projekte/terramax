function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object'
    ? value as Record<string, unknown>
    : {}
}

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replaceAll('(fiktiv)', '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

export function reviseAssistantPlan(
  message: string,
  data: Record<string, unknown>,
): { message: string; data: Record<string, unknown> } | null {

  const input = normalize(message)

  if (!/\b(abgesagt|absage|streiche|entferne)\b/.test(input)) {
    return null
  }

  if (/\b(nicht|keine|undo|rückgängig)\b/.test(input)) {
    return null
  }

  const plan = record(data.plan)

  if (!Array.isArray(plan.visits)) {
    return null
  }

  const visits = plan.visits.map(record)

  const matches = visits.filter((visit) => {
    const customer = record(visit.customer)
    const name = normalize(typeof customer.name === 'string' ? customer.name : '')

    return name.length > 0
      && ` ${input} `.includes(` ${name} `)
  })

  if (matches.length !== 1) {
    return {
      message: 'Welcher Kunde soll aus dem Tourenvorschlag entfernt werden? Bitte nenne seinen Namen eindeutig.',
      data: { ...data, showRoute: false },
    }
  }

  const excluded = matches[0]
  const customer = record(excluded.customer)

  const remaining = visits
    .filter((visit) => visit !== excluded)
    .map((visit, index) => {
      const updated = {
        ...visit,
        position: index + 1,
      } as Record<string, unknown>

      delete updated.distanceFromPreviousKm

      return updated
    })

  const updatedPlan: Record<string, unknown> = {
    ...plan,
    visits: remaining,
  }

  delete updatedPlan.totalDistanceKm

  const text = [
    `${String(customer.name)} wurde aus dem Tourenvorschlag entfernt.`,
    '',
    `Verbleibende Kunden: ${remaining.length}`,
    '',
    ...remaining.map((visit, index) => {
      const customer = record(visit.customer)
      return `${index + 1}. ${String(customer.name)}`
    }),
    '',
    'Die Straßenroute wird für die verbleibenden Kunden neu berechnet.',
    'Es wurde keine gespeicherte Tour verändert.',
  ].join('\n')

  return {
    message: text,
    data: {
      ...data,
      plan: updatedPlan,
      showRoute: true,
    },
  }
}
