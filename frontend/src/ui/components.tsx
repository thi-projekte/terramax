import { useEffect, useState, type ReactNode } from 'react'
import './ui.css'

// Bausteine nach dem Vision-Prototyp (docs/vision/TerraMax_Interactive.html: card, sec, kpiCard, Drawer, Modal).

type CardProps = {
  title?: ReactNode
  sub?: ReactNode
  actions?: ReactNode
  flush?: boolean
  className?: string
  children?: ReactNode
}

export function Card({ title, sub, actions, flush, className, children }: CardProps) {
  return (
    <section className={`card ${className ?? ''}`}>
      {(title || actions) && (
        <header className="card-h">
          <div>
            {title && <h2>{title}</h2>}
            {sub && <div className="sub">{sub}</div>}
          </div>
          {actions && <div className="row">{actions}</div>}
        </header>
      )}
      {children !== undefined && <div className={`card-b ${flush ? 'flush' : ''}`}>{children}</div>}
    </section>
  )
}

type SectionProps = {
  title: ReactNode
  sub?: ReactNode
  meta?: ReactNode
  defaultOpen?: boolean
  pad?: boolean
  children: ReactNode
}

/** Aufklappbarer Abschnitt (im Prototyp `sec(...)`). */
export function Section({ title, sub, meta, defaultOpen = false, pad = true, children }: SectionProps) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className={`sec ${open ? 'open' : ''}`}>
      <button type="button" className="sec-h" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="chev" aria-hidden="true">
          ›
        </span>
        <span>
          <h2>{title}</h2>
          {sub && <span className="sub">{sub}</span>}
        </span>
        {meta && <span className="meta">{meta}</span>}
      </button>
      {open && <div className={`sec-b ${pad ? 'pad' : ''}`}>{children}</div>}
    </section>
  )
}

type KpiProps = {
  label: string
  /** null = Wert noch nicht verfügbar (Backlog) */
  value: ReactNode | null
  hint?: ReactNode
  onClick?: () => void
}

export function KpiCard({ label, value, hint, onClick }: KpiProps) {
  const body = (
    <>
      <span className={`v ${value === null ? 'na' : ''}`}>{value ?? '–'}</span>
      <span className="l">{label}</span>
      <span className="d">{value === null ? 'Noch nicht verfügbar' : hint}</span>
    </>
  )
  return onClick ? (
    <button type="button" className="kpi" onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className="kpi">{body}</div>
  )
}

/** Platzhalter für Funktionen aus dem Prototyp, die es im Backend noch nicht gibt (Liste: docs/vision/BACKLOG-UI.md). */
export function ComingSoon({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="coming">
      <b>{title}</b>
      <span className="small">
        {children ?? 'Noch nicht verfügbar, ist bereits eingeplant.'}
      </span>
    </div>
  )
}

export function Loading({ error, loading }: { error: string | null; loading: boolean }) {
  if (error) return <p className="hint crit">{error}</p>
  if (loading) return <p className="empty">Wird geladen …</p>
  return null
}

function useEscape(onClose: () => void, active: boolean) {
  useEffect(() => {
    if (!active) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose, active])
}

type DrawerProps = {
  open: boolean
  kind: string
  title: ReactNode
  onClose: () => void
  children: ReactNode
}

/** Detailpanel rechts (im Prototyp `#drawer`). */
export function Drawer({ open, kind, title, onClose, children }: DrawerProps) {
  useEscape(onClose, open)
  return (
    <aside className={`drawer ${open ? 'open' : ''}`} aria-hidden={!open}>
      <header className="drawer-h">
        <div>
          <div className="kind">{kind}</div>
          <h2>{title}</h2>
        </div>
        <button type="button" className="btn ghost sm" onClick={onClose} aria-label="Schließen">
          ✕
        </button>
      </header>
      {open && <div className="drawer-b">{children}</div>}
    </aside>
  )
}

type ModalProps = {
  title: ReactNode
  onClose: () => void
  children: ReactNode
}

export function Modal({ title, onClose, children }: ModalProps) {
  useEscape(onClose, true)
  return (
    <div
      className="modal-back"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="modal" role="dialog" aria-modal="true">
        <header className="modal-h">
          <h2>{title}</h2>
          <button type="button" className="btn ghost sm" onClick={onClose} aria-label="Schließen">
            ✕
          </button>
        </header>
        <div className="modal-b">{children}</div>
      </div>
    </div>
  )
}
