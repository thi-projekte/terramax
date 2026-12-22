import { MODE_LABEL, NAV, SECTION_LABEL, menueEintrag, type Mode, type ViewId } from './navigation'

type Props = {
  /** Nur auf dem Handy relevant: Menü als Schublade ausgeklappt */
  open?: boolean
  /** Ab Tablet-Breite: Seitenleiste als schmale Icon-Leiste */
  collapsed?: boolean
  /** Ab Tablet-Breite: Seitenleiste ein- oder ausklappen */
  onToggleCollapse?: () => void
  modes: Mode[]
  mode: Mode
  view: ViewId
  displayName: string
  onMode: (mode: Mode) => void
  onView: (view: ViewId) => void
  onSignOut: () => void
  /** Zähler hinter einem Eintrag, z. B. ungelesene Mitteilungen */
  badges?: Partial<Record<ViewId, number>>
}

function Logo() {
  // Sechseck-Logo aus dem Prototyp
  return (
    <svg className="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16 2 28 9v14L16 30 4 23V9z" fill="#f2a600" />
      <path d="M16 8.5 22.5 12.25v7.5L16 23.5 9.5 19.75v-7.5z" fill="#fff" opacity=".9" />
    </svg>
  )
}

export default function Sidebar({ open = false, collapsed = false, onToggleCollapse, modes, mode, view, displayName, onMode, onView, onSignOut, badges }: Props) {
  const entries = NAV.filter((n) => n.mode === mode && !n.nurReiter)
  // Bereiche neben der Karte (z. B. Lagebild) gehören zum Eintrag „Karte“ (#194)
  const aktiv = menueEintrag(view, mode)
  const shared = NAV.filter((n) => n.mode === null)

  const navButton = (id: ViewId, icon: string, label: string) => (
    <button
      key={id}
      type="button"
      className={aktiv === id ? 'on' : ''}
      aria-current={aktiv === id ? 'page' : undefined}
      title={collapsed ? label : undefined}
      onClick={() => onView(id)}
    >
      <span className="ico" aria-hidden="true">
        {icon}
      </span>
      <span className="lbl">{label}</span>
      {!!badges?.[id] && (
        <span className="badge" aria-label={`${badges[id]} neu`}>
          {badges[id]}
        </span>
      )}
    </button>
  )

  return (
    <aside id="app-sidebar" className={`sidebar${open ? ' open' : ''}${collapsed ? ' collapsed' : ''}`}>
      <div className="brand">
        <Logo />
        <div className="brand-text">
          <div className="brand-name">TerraMax</div>
          <div className="brand-sub">Vertrieb &amp; Marktentwicklung</div>
        </div>
        {onToggleCollapse && (
          <button
            type="button"
            className="side-collapse"
            aria-label={collapsed ? 'Seitenleiste ausklappen' : 'Seitenleiste einklappen'}
            aria-expanded={!collapsed}
            aria-controls="app-sidebar"
            title={collapsed ? 'Ausklappen' : 'Einklappen'}
            onClick={onToggleCollapse}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m11 17-5-5 5-5" />
              <path d="m18 17-5-5 5-5" />
            </svg>
          </button>
        )}
      </div>

      {modes.length > 1 && (
        <div className="role-switch" role="group" aria-label="Rolle">
          {modes.map((m) => (
            <button
              key={m}
              type="button"
              className={m === mode ? 'on' : ''}
              title={collapsed ? MODE_LABEL[m] : undefined}
              aria-label={MODE_LABEL[m]}
              onClick={() => onMode(m)}
            >
              <span className="lbl">{MODE_LABEL[m]}</span>
              <span className="short" aria-hidden="true">
                {m === 'sales' ? 'SP' : 'DP'}
              </span>
            </button>
          ))}
        </div>
      )}

      {modes.length > 0 && (
        <nav className="nav" aria-label="Bereiche">
          <div className="nav-sec">{SECTION_LABEL[mode]}</div>
          {entries.map((n) => navButton(n.id, n.icon, n.label))}
          <div className="nav-sec">Gemeinsam</div>
          {shared.map((n) => navButton(n.id, n.icon, n.label))}
        </nav>
      )}

      <div className="side-foot">
        <div className="who">
          <span className="who-label">Angemeldet als</span>
          <span className="who-name">{displayName}</span>
        </div>
        <button type="button" title={collapsed ? 'Abmelden' : undefined} aria-label="Abmelden" onClick={onSignOut}>
          <span aria-hidden="true">⎋</span>
          <span className="lbl"> Abmelden</span>
        </button>
      </div>
    </aside>
  )
}
