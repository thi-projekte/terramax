import { describe, expect, it } from 'vitest'
import { istProtokollabfrage } from './protocolAssistantLogic'

describe('Abgrenzung von Besuchsergebnissen und Protokollanfragen', () => {
  it.each([
    'Zeige mir die Ergebnisse meiner letzten Besuchstour auf der Karte.',
    'Zeige mir die Besuchsergebnisse der Tour 2.',
    'Zeige den Besuchsstatus meiner letzten Tour.',
  ])('ist keine Protokollanfrage: %s', (text) => {
    expect(istProtokollabfrage(text)).toBe(false)
  })

  it.each([
    'Zeige mir das letzte Besuchsprotokoll.',
    'Was wurde beim letzten Besuch besprochen?',
  ])('erkennt weiterhin Protokollanfragen: %s', (text) => {
    expect(istProtokollabfrage(text)).toBe(true)
  })
})
