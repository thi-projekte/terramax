import { describe, expect, it } from 'vitest'
import { isEmailHistoryQuestion } from './emailHistoryQuestion'

describe('email history intent', () => {
  it.each([
    'Hat Hof Huber auf das Angebot geantwortet?',
    'Zeige mir die E-Mail-Historie',
    'Wann wurde das Angebot versendet?',
  ])('recognizes history requests: %s', (text) => {
    expect(isEmailHistoryQuestion(text)).toBe(true)
  })
  it.each([
    'Schreibe mir eine E-Mail an Hof Huber',
    'Erstelle ein Angebot',
    'Zeige mir die Besuchsergebnisse der Tour 2',
  ])('does not intercept unrelated requests: %s', (text) => {
    expect(isEmailHistoryQuestion(text)).toBe(false)
  })
})
