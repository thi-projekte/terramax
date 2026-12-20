export function withoutTrailingPunctuation(text: string): string {
  let end = text.length
  while (end > 0 && '.!?'.includes(text.charAt(end - 1))) {
    end--
  }
  return text.slice(0, end)
}

// The customer name must reach the end of the question, apart from punctuation.
// Look only in the punctuation-free suffix instead of retrying the whole tail.
export function customerNameAtEnd(text: string): string | undefined {
  const end = withoutTrailingPunctuation(text)
  const start = Math.max(
    end.lastIndexOf('.'),
    end.lastIndexOf('!'),
    end.lastIndexOf('?'),
  ) + 1
  const suffix = end.slice(start)
  const marker = /\b(?:für|von)\s/i.exec(suffix)
  if (!marker) return undefined

  const name = suffix.slice(marker.index + marker[0].length)
  return name.trimStart() || name.slice(-1) || undefined
}

export function namedTranscript(text: string): [string, string] | null {
  const prefix = /^für\s/i.exec(text)
  if (!prefix) return null

  const rest = text.slice(prefix[0].length)
  const delimiter = rest.search(/[.!?:]/)
  if (delimiter <= 0) return null

  const name = rest.slice(0, delimiter)
  return [name.trimStart() || name.slice(-1), rest.slice(delimiter + 1)]
}

export function isRoutePreviewQuestion(text: string): boolean {
  const prefix = /^(?:bitte\s+)?(?:zeige mir|zeige?|öffne)\s+/i.exec(text)
  if (!prefix) return false

  const rest = text.slice(prefix[0].length)
  return /^(?:mir\s+)?(?:(?:die|diese|meine)\s+)?(?:tourenroute|route|tour)(?:\s+(?:an|auf der karte))?[.!?]?$/i.test(rest)
}
