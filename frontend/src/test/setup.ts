import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// Mapbox GL startet beim Import einen Web Worker, den jsdom nicht kann. Die Tests nutzen Fake-Karten,
// deshalb reicht ein leeres Modul.
vi.mock('mapbox-gl', () => ({ default: {} }))

afterEach(() => {
  cleanup()
})
