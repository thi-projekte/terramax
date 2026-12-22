export function withOccurrenceKeys<T>(
  values: readonly T[],
  identity: (value: T) => string,
): { key: string; value: T }[] {
  const counts = new Map<string, number>()

  return values.map(value => {
    const id = identity(value)
    const occurrence = counts.get(id) ?? 0
    counts.set(id, occurrence + 1)
    return { key: JSON.stringify([id, occurrence]), value }
  })
}
