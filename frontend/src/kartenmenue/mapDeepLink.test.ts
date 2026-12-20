import { describe, expect, it } from 'vitest'
import { readMapDeepLink } from './mapDeepLink'
import { defaultLayers } from './menuState'

describe('readMapDeepLink', () => {
  const config = {
    version: 1,
    layers: defaultLayers(),
    analysis: null,
    kamera: {
      center: [14.2, 47.6],
      zoom: 6.1,
      bearing: 0,
      pitch: 0
    }
  }

  it('erkennt eine URL ohne Kartenkonfiguration', () => {
    expect(readMapDeepLink('')).toEqual({
      status: 'absent'
    })
  })

  it('liest eine gültige Kartenkonfiguration', () => {
    const query = new URLSearchParams({
      mapConfig: JSON.stringify(config)
    })

    expect(readMapDeepLink(query.toString())).toEqual({
      status: 'valid',
      config
    })
  })

  it('weist ungültiges JSON zurück', () => {
    expect(readMapDeepLink('?mapConfig=kaputt')).toEqual({
      status: 'invalid'
    })
  })

  it('weist unbekannte Versionen zurück', () => {
    const query = new URLSearchParams({
      mapConfig: JSON.stringify({
        ...config,
        version: 99
      })
    })

    expect(readMapDeepLink(query.toString())).toEqual({
      status: 'invalid'
    })
  })

  it('weist doppelte Parameter zurück', () => {
    expect(
      readMapDeepLink('?mapConfig=a&mapConfig=b')
    ).toEqual({ status: 'invalid' })
  })

  it('weist übergroße Konfigurationen zurück', () => {
    expect(
      readMapDeepLink('?mapConfig=' + 'a'.repeat(8193))
    ).toEqual({ status: 'invalid' })
  })
})
