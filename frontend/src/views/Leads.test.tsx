// „Lead öffnen“ aus einer Mitteilung, während die Leads-Ansicht schon offen ist (#192)
import { render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, expect, test, vi } from 'vitest'
import { getCustomers, getLeads, type Customer, type Lead } from '../api/terramaxApi'
import { ShellContext, useShell, type Shell } from '../shell/shellContext'
import Leads from './Leads'

vi.mock('../keycloak', () => ({ default: { tokenParsed: undefined } }))
vi.mock('../api/terramaxApi', async (original) => ({
  ...(await original<typeof import('../api/terramaxApi')>()),
  getLeads: vi.fn(),
  getCustomers: vi.fn(),
}))
vi.mock('./LeadDetail', () => ({ default: ({ lead }: { lead: Lead | null }) => <p>Detail: {lead?.name ?? 'keins'}</p> }))
vi.mock('./CustomerDrawer', () => ({
  default: ({ customerId, children }: { customerId: number | null; children?: ReactNode }) => (
    <>
      <p>Drawer: {customerId ?? 'zu'}</p>
      {children}
    </>
  ),
}))

const lead = (customerId: number, name: string) => ({ customerId, name, status: 'LEAD', source: 'MESSE' }) as Lead

function Ansicht({ leadFokus = null, fokus = null }: Partial<Pick<Shell, 'leadFokus' | 'fokus'>>) {
  const shell = useShell()
  return (
    <ShellContext.Provider value={{ ...shell, leadFokus, fokus }}>
      <Leads />
    </ShellContext.Provider>
  )
}

beforeEach(() => {
  vi.mocked(getLeads).mockReset()
  vi.mocked(getCustomers).mockReset()
  vi.mocked(getCustomers).mockResolvedValue([])
})

test('ein eben erfasster Lead fehlt in der offenen Liste: neu laden und öffnen', async () => {
  vi.mocked(getLeads).mockResolvedValueOnce([lead(1, 'Alt')]).mockResolvedValue([lead(1, 'Alt'), lead(2, 'Neu')])
  const { rerender } = render(<Ansicht leadFokus={null} />)
  await screen.findByText('Alt')

  rerender(<Ansicht leadFokus={{ customerId: 2, key: 1 }} />)

  await screen.findByText('Detail: Neu')
  expect(getLeads).toHaveBeenCalledTimes(2)
  expect(screen.queryByText('Dieser Kunde ist nicht mehr vorhanden.')).toBeNull()
})

test('fehlt er auch in der neuen Liste, geht es zu den Kunden', async () => {
  vi.mocked(getLeads).mockImplementation(async () => [lead(1, 'Alt')])
  const { rerender } = render(<Ansicht leadFokus={null} />)
  await screen.findByText('Alt')

  rerender(<Ansicht leadFokus={{ customerId: 9, key: 1 }} />)

  await screen.findByText('Dieser Kunde ist nicht mehr vorhanden.')
  await waitFor(() => expect(getLeads).toHaveBeenCalledTimes(2))
})

test('„Kunde öffnen“ aus Tour oder Protokoll öffnet den Kunden, danach geht ein Lead aus der Glocke weiter', async () => {
  vi.mocked(getLeads).mockImplementation(async () => [lead(1, 'Alt')])
  vi.mocked(getCustomers).mockResolvedValue([{ id: 5, name: 'Hof Huber', status: 'CUSTOMER' } as Customer])
  const { rerender } = render(<Ansicht fokus={{ art: 'kunde', id: 5, key: 1 }} />)

  await screen.findByText('Drawer: 5')
  expect(screen.queryByText('Dieser Kunde ist nicht mehr vorhanden.')).toBeNull()

  rerender(<Ansicht leadFokus={{ customerId: 1, key: 2 }} />)
  await screen.findByText('Detail: Alt')
})
