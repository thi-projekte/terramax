import { describe, expect, it } from 'vitest'
import { fakeMap } from './test/fakeMap'
import { isCellStatusPopupActive, isMarketGridPopupActive } from './cellPopupMode'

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

describe('isMarketGridPopupActive', () => {
  it('Marktraster an, Marktlücken aus: Hektar-Popup', () => {
    const { map } = fakeMap(['h3-fill', 'cell-colours-fill', 'white-spots-fill'], { 'white-spots-fill': 'none' })
    expect(isMarketGridPopupActive(map)).toBe(true)
  })

  it('Marktraster im Kartenmenü ausgeschaltet: kein Hektar-Popup', () => {
    const { map } = fakeMap(['h3-fill'], { 'h3-fill': 'none' })
    expect(isMarketGridPopupActive(map)).toBe(false)
  })

  it('Marktlücken an: Zellstatus statt Hektar-Popup', () => {
    const { map } = fakeMap(['h3-fill', 'cell-colours-fill', 'white-spots-fill'], { 'white-spots-fill': 'visible' })
    expect(isMarketGridPopupActive(map)).toBe(false)
  })

  it('Raster noch nicht geladen: kein Popup', () => {
    expect(isMarketGridPopupActive(fakeMap([]).map)).toBe(false)
  })
})
