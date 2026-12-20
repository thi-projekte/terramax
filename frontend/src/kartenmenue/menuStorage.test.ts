import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defaultState, setLayer } from './menuState'
import { loadState, saveState, STORAGE_KEY, useKartenmenueState } from './menuStorage'

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

describe('loadState', () => {
  it('liefert ohne Eintrag den Standard', () => {
    expect(loadState()).toEqual(defaultState())
  })

  it('liest einen gespeicherten Zustand', () => {
    const state = setLayer(defaultState(), 'whiteSpots', true)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    expect(loadState()).toEqual(state)
  })

  it('lädt einen alten Zustand ohne Marktraster unter demselben Schlüssel, das Raster ist dann sichtbar', () => {
    const alt = setLayer(setLayer(defaultState(), 'territories', false), 'whiteSpots', true)
    const { marketGrid: _neu, ...alteLayers } = alt.layers
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...alt, layers: alteLayers }))
    const state = loadState()
    expect(state.layers.marketGrid).toBe(true)
    expect(state.layers.territories).toBe(false)
    expect(state.layers.whiteSpots).toBe(true)
  })

  it('liefert bei kaputtem Inhalt den Standard', () => {
    localStorage.setItem(STORAGE_KEY, '{kaputt')
    expect(loadState()).toEqual(defaultState())
  })

  it('liefert den Standard, wenn der Speicher wirft (privater Modus)', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('gesperrt', 'SecurityError')
    })
    expect(loadState()).toEqual(defaultState())
  })

  it('liefert den Standard, wenn es keinen Speicher gibt', () => {
    vi.spyOn(globalThis, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('gesperrt', 'SecurityError')
    })
    expect(loadState()).toEqual(defaultState())
  })
})

describe('saveState', () => {
  it('schreibt unter dem versionierten Schlüssel', () => {
    const state = setLayer(defaultState(), 'leadsLost', true)
    saveState(state)
    expect(STORAGE_KEY).toBe('terramax.kartenmenue.v1')
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '')).toEqual(state)
  })

  it('wirft nicht, wenn der Speicher voll oder gesperrt ist', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('voll', 'QuotaExceededError')
    })
    expect(() => saveState(defaultState())).not.toThrow()
  })

  it('nutzt einen übergebenen Speicher', () => {
    const storage = { getItem: vi.fn(() => null), setItem: vi.fn() } as unknown as Storage
    saveState(defaultState(), storage)
    expect(storage.setItem).toHaveBeenCalledWith(STORAGE_KEY, expect.any(String))
    expect(loadState(storage)).toEqual(defaultState())
  })
})

describe('useKartenmenueState', () => {
  it('lädt beim Start und speichert jede Änderung', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(setLayer(defaultState(), 'territories', false)))
    const { result } = renderHook(() => useKartenmenueState())
    expect(result.current[0].layers.territories).toBe(false)

    act(() => result.current[1]((state) => setLayer(state, 'isochrones', true)))
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '').layers.isochrones).toBe(true)
  })
})
