// Tests für das Speichern des Gelesen/Archiv-Status (#193)
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import { LEAD_CAPTURED, fetchNotifications, setNotificationStatus } from '../api/notificationApi'
import { useMitteilungen } from './mitteilungen'

vi.mock('../keycloak', () => ({ default: { tokenParsed: { sub: 'dana' } } }))
vi.mock('../api/terramaxApi', () => ({ getLeads: vi.fn(async () => []) }))
vi.mock('../api/notificationApi', async (original) => ({
  ...(await original<typeof import('../api/notificationApi')>()),
  fetchNotifications: vi.fn(),
  setNotificationStatus: vi.fn(),
  streamNotifications: vi.fn(() => new Promise(() => {})),
}))

beforeEach(() => {
  vi.mocked(fetchNotifications).mockReset()
  vi.mocked(setNotificationStatus).mockReset()
  vi.mocked(fetchNotifications).mockImplementation(async () => [
    {
      id: 'h1',
      type: LEAD_CAPTURED,
      time: '2026-12-21T05:00:00Z',
      subject: null,
      actor: 'sam',
      data: { customerId: 3 },
      read: false,
      archived: false,
    },
  ])
})

test('die Meldung bleibt nach dem Neuladen stehen und geht, sobald das Speichern klappt', async () => {
  vi.mocked(setNotificationStatus).mockRejectedValueOnce(new Error('Status 503'))
  const { result } = renderHook(() => useMitteilungen(true))
  await waitFor(() => expect(result.current.ungelesen).toBe(1))

  act(() => result.current.markieren(['h1'], { read: true }))
  // Neu geladen: der Stand des Servers (ungelesen) ist zurück, die Meldung noch da
  await waitFor(() => expect(fetchNotifications).toHaveBeenCalledTimes(2))
  await waitFor(() => expect(result.current.loading).toBe(false))
  expect(result.current.ungelesen).toBe(1)
  expect(result.current.speicherFehler).toBe('Status 503')

  vi.mocked(setNotificationStatus).mockResolvedValueOnce(undefined as never)
  act(() => result.current.markieren(['h1'], { read: true }))
  await waitFor(() => expect(result.current.speicherFehler).toBeNull())
})
