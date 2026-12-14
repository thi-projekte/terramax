import { describe, expect, it } from 'vitest'
import { fakeMap } from './test/fakeMap'
import { isCellStatusPopupActive } from './cellPopupMode'

describe('isCellStatusPopupActive', () => {
  it('Marktlücken an: Zellstatus-Popup', () => {
    const { map } = fakeMap(['cell-colours-fill', 'white-spots-fill'], { 'white-spots-fill': 'visible' })
    expect(isCellStatusPopupActive(map)).toBe(true)
  })

  it('Marktlücken aus (Standard): Hektar-Popup', () => {
    const { map } = fakeMap(['cell-colours-fill', 'white-spots-fill'], { 'white-spots-fill': 'none' })
    expect(isCellStatusPopupActive(map)).toBe(false)
  })

  it('ohne geladenen Zellstatus oder ohne Marktlücken: immer Hektar-Popup', () => {
    expect(isCellStatusPopupActive(fakeMap(['white-spots-fill']).map)).toBe(false)
    expect(isCellStatusPopupActive(fakeMap(['cell-colours-fill']).map)).toBe(false)
  })
})
