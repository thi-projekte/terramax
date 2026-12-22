import { describe, expect, it } from 'vitest'
import {
  customerNameAtEnd,
  isRoutePreviewQuestion,
  namedTranscript,
  withoutTrailingPunctuation,
} from './assistantText'
import { withOccurrenceKeys } from './stableListKeys'

describe('assistant text parsing', () => {
  it('extracts the customer from a follow-up command', () => {
    expect(customerNameAtEnd('Erstelle Folgeaufgaben für Testbetrieb 05.')).toBe('Testbetrieb 05')
  })

  it('accepts multiple separators and trailing punctuation', () => {
    expect(customerNameAtEnd('Protokoll VON   Musterbetrieb?!')).toBe('Musterbetrieb')
  })

  it('does not extract an incomplete customer name', () => {
    expect(customerNameAtEnd('Protokoll für.')).toBeUndefined()
    expect(customerNameAtEnd('Protokoll für Dr. Beispiel')).toBeUndefined()
  })

  it('uses the first eligible marker in the suffix', () => {
    expect(customerNameAtEnd('Hallo. Protokoll für A von B!')).toBe('A von B')
  })

  it('handles a long invalid suffix', () => {
    expect(customerNameAtEnd('für A '.repeat(4000) + ':!x?')).toBeUndefined()
  })

  it('removes only final punctuation before normalizing', () => {
    expect(withoutTrailingPunctuation('A. B?!')).toBe('A. B')
    expect(withoutTrailingPunctuation('A. ')).toBe('A. ')
  })

  it('separates name and multiline conversation notes', () => {
    const result = namedTranscript('für Musterbetrieb: Angebot besprochen.\nTermin vereinbart.')
    expect(result?.[0]).toBe('Musterbetrieb')
    expect(result?.[1].trim()).toBe('Angebot besprochen.\nTermin vereinbart.')
  })

  it('rejects a missing transcript delimiter', () => {
    expect(namedTranscript('für Musterbetrieb')).toBeNull()
  })

  it('recognizes existing route-preview commands', () => {
    expect(isRoutePreviewQuestion('Bitte zeige mir die Tour auf der Karte.')).toBe(true)
    expect(isRoutePreviewQuestion('Öffne meine Tourenroute')).toBe(true)
    expect(isRoutePreviewQuestion('Zeige mir mir die Route')).toBe(true)
    expect(isRoutePreviewQuestion('Zeig Route an!')).toBe(true)
    expect(isRoutePreviewQuestion('Plane die Tour')).toBe(false)
    expect(isRoutePreviewQuestion('Zeige  mir mir die Route')).toBe(false)
  })
})

describe('stable keys for immutable data', () => {
  it('distinguishes duplicate values and preserves distinct keys after reordering', () => {
    const first = withOccurrenceKeys(['A', 'B', 'A'], value => value)
    const second = withOccurrenceKeys(['B', 'A', 'A'], value => value)
    expect(new Set(first.map(entry => entry.key)).size).toBe(3)
    expect(second[0].key).toBe(first[1].key)
    expect(second[1].key).toBe(first[0].key)
    expect(second[2].key).toBe(first[2].key)
  })
})
