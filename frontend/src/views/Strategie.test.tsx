import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ShellContext, type Shell } from '../shell/shellContext'
import Strategie from './Strategie'

const karte = vi.hoisted(() => vi.fn())
vi.mock('../AustriaMap', () => ({
  default: (props: Record<string, unknown>) => {
    karte(props)
    return <p>Karte</p>
  }
}))

describe('Strategische Karte', () => {
  it('bietet Fahrzeit und Standortsimulation an, zeigt die Lücken aber erst mit den Fahrzeitzonen (#194)', () => {
    render(
      <ShellContext.Provider value={{ kartenFokus: null } as Shell}>
        <Strategie />
      </ShellContext.Provider>
    )
    expect(screen.getByText('Karte')).toBeTruthy()
    const props = karte.mock.lastCall?.[0]
    expect(props.showCoverage).not.toBe(false)
    expect(props.gapsOnlyWithZones).toBe(true)
  })
})
