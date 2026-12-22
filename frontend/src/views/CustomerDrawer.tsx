import { useCallback, type ReactNode } from 'react'
import { getCustomerProtocols } from '../api/terramaxApi'
import { useApi } from '../api/useApi'
import { Drawer, Loading } from '../ui/components'
import { datum } from '../ui/format'

type Props = {
  customerId: number | null
  kind: string
  title: ReactNode
  onClose: () => void
  children: ReactNode
}

/** Detailpanel für Lead oder Kunde: Stammdaten (children) und darunter die Besuchsprotokolle. */
export default function CustomerDrawer({ customerId, kind, title, onClose, children }: Props) {
  return (
    <Drawer open={customerId !== null} kind={kind} title={title} onClose={onClose}>
      {children}
      {customerId !== null && <ProtocolList key={`protokolle-${customerId}`} customerId={customerId} />}
    </Drawer>
  )
}

function ProtocolList({ customerId }: { customerId: number }) {
  const load = useCallback(() => getCustomerProtocols(customerId), [customerId])
  const { data, error, loading } = useApi(load)

  return (
    <div className="stack-s">
      <div className="cap">Besuchsprotokolle</div>
      <Loading error={error} loading={loading} />
      {data && data.length === 0 && <p className="empty">Noch keine Protokolle.</p>}
      {data?.map((p) => (
        <div key={p.id} className="card card-b stack-s">
          <div className="between">
            <span className="strong">Protokoll P-{p.id}</span>
            <span className="small muted">{datum(p.createdAt)}</span>
          </div>
          {p.outcome && <p className="small">{p.outcome}</p>}
          {p.followUpDate && (
            <span className={`tag ${p.followUpDoneAt ? 'good' : 'warn'}`}>
              Follow-up {datum(p.followUpDate)}
              {p.followUpDoneAt ? ' · erledigt' : ''}
            </span>
          )}
        </div>
      ))}
    </div>
  )
}
