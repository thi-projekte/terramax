import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  aktuelleAufgabe: vi.fn(),
  variablen: vi.fn(),
  getTour: vi.fn(),
  getTourProtocols: vi.fn(),
  getMyDealer: vi.fn(),
}))

vi.mock('../tour/engineApi', () => ({
  aktuelleAufgabe: mocks.aktuelleAufgabe,
  variablen: mocks.variablen,
}))

vi.mock('../api/terramaxApi', () => ({
  getTour: mocks.getTour,
  getTours: vi.fn(),
  getTourProtocols: mocks.getTourProtocols,
  getMyDealer: mocks.getMyDealer,
}))

vi.mock('../roles', () => ({
  hasRole: () => true,
  ROLES: { SALES_PROFESSIONAL: 'sales-professional' },
}))

vi.mock('../speech/protocol', () => ({
  generateProtocol: vi.fn(),
}))

vi.mock('../tour/useFahrroute', () => ({
  ladeStrassenRoute: vi.fn(),
}))

import { aktuellerProtokollBesuch } from './protocolAssistantLogic'
import { aktuelleTour } from './tourOptimization'

function tour(status: string) {
  return {
    id: 1,
    status,
    processInstanceId: 'process-1',
    customers: [4, 5].map((id, index) => ({
      customerId: id,
      name: `Testbetrieb ${id}`,
      status: 'OFFEN',
      position: index + 1,
      latitude: 48 + index * 0.1,
      longitude: 15 + index * 0.1,
      region: 'Testregion',
      customerStatus: 'CUSTOMER',
    })),
  }
}

function task(key: string) {
  mocks.aktuelleAufgabe.mockResolvedValue({
    id: 'task-1',
    processInstanceId: 'process-1',
    taskDefinitionKey: key,
  })
}

beforeEach(() => {
  vi.resetAllMocks()
  mocks.variablen.mockResolvedValue({
    tourId: 1,
    kunde: { kundeId: '4', ort: 'Testregion' },
  })
  mocks.getTourProtocols.mockResolvedValue([])
  mocks.getMyDealer.mockResolvedValue({
    name: 'Testhaendler',
    latitude: 48,
    longitude: 15,
  })
})

describe('Tourenstatus im KI-Assistenten', () => {
  it.each(['planned', 'in_progress'])(
    'erlaubt Protokolle bei %s',
    async (status) => {
      task('Task_SprachnotizAufnehmen')
      mocks.getTour.mockResolvedValue(tour(status))
      await expect(aktuellerProtokollBesuch())
        .resolves.toMatchObject({ tourId: 1, customerId: 4 })
    },
  )

  it.each(['planned', 'in_progress'])(
    'erlaubt Tourenoptimierung bei %s',
    async (status) => {
      task('Task_BesuchVorbereiten')
      mocks.getTour.mockResolvedValue(tour(status))
      const result = await aktuelleTour()
      expect(result.halte.map((halt) => halt.kundeId))
        .toEqual(['4', '5'])
    },
  )

  it.each(['completed', 'aborted', 'discarded'])(
    'verweigert Protokolle bei %s',
    async (status) => {
      task('Task_SprachnotizAufnehmen')
      mocks.getTour.mockResolvedValue(tour(status))
      await expect(aktuellerProtokollBesuch()).rejects.toThrow()
    },
  )

  it.each(['completed', 'aborted', 'discarded'])(
    'verweigert Tourenoptimierung bei %s',
    async (status) => {
      task('Task_BesuchVorbereiten')
      mocks.getTour.mockResolvedValue(tour(status))
      await expect(aktuelleTour()).rejects.toThrow()
    },
  )
})
