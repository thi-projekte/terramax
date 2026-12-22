// Block „Ansichten“ im Bereich Ebenen (#185, #188): feste Vorlagen für alle, dazu für den Dealer Principal
// „Meine Ansichten“ mit Speichern, Laden, Umbenennen, Übernehmen und Löschen. Teilen und Empfehlen kann das
// Backend, sie werden hier bewusst nicht angeboten.

import { useState, type FormEvent } from 'react'
import { MAP_VIEW_DESCRIPTION_MAX, MAP_VIEW_NAME_MAX, MapViewNameTakenError, type MapView } from '../api/mapViewApi'
import { matchesConfig, parseConfig, type AnsichtConfig } from './ansichtConfig'
import type { Mode } from '../shell/navigation'
import { activePreset, presetsFuer, type KartenmenueState, type PresetId } from './menuState'
import { fehlerText, type MeineAnsichten } from './meineAnsichten'

/** Was „Meine Ansichten“ braucht; fehlt es, gibt es nur die Vorlagen (Sales Professional). */
export type EigeneAnsichten = Readonly<{
  ansichten: MeineAnsichten
  /** Lädt die Ansicht auf die Karte; false, wenn ihre config nicht lesbar ist */
  onLoad: (view: MapView) => boolean
  /** Aktueller Kartenstand zum Speichern */
  currentConfig: () => AnsichtConfig
}>

type Props = Readonly<{
  state: KartenmenueState
  /** bestimmt, welche Vorlagen es gibt */
  rolle?: Mode
  onPreset: (id: PresetId) => void
  onToggle: () => void
  eigene?: EigeneAnsichten | null
}>

function Vorlagen({ state, rolle, onPreset }: Readonly<Pick<Props, 'state' | 'rolle' | 'onPreset'>>) {
  const active = activePreset(state)
  return (
    <div className="km-presets" role="group" aria-label="Vordefinierte Ansichten">
      {presetsFuer(rolle).map((preset) => (
        <button
          key={preset.id}
          type="button"
          className={`btn sm${active === preset.id ? ' on' : ''}`}
          aria-pressed={active === preset.id}
          onClick={() => onPreset(preset.id)}
        >
          {preset.label}
        </button>
      ))}
    </div>
  )
}

type FormProps = Readonly<{
  title: string
  submitLabel: string
  initialName?: string
  initialDescription?: string
  onSubmit: (name: string, description: string) => Promise<void>
  onCancel: () => void
}>

/** Kleiner Dialog im Menü: Name und optionale Beschreibung */
function AnsichtForm({ title, submitLabel, initialName = '', initialDescription = '', onSubmit, onCancel }: FormProps) {
  const [name, setName] = useState(initialName)
  const [description, setDescription] = useState(initialDescription)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<{ message: string; retry: boolean } | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy || name.trim() === '') return
    setBusy(true)
    setError(null)
    try {
      await onSubmit(name.trim(), description.trim())
    } catch (e) {
      // 409: anderer Name nötig; sonst (z. B. Netzwerk) dasselbe noch einmal versuchen
      setError({ message: fehlerText(e), retry: !(e instanceof MapViewNameTakenError) })
      setBusy(false)
    }
  }

  return (
    <form className="km-view-form" role="dialog" aria-label={title} onSubmit={submit}>
      <label>
        Name
        <input
          type="text"
          value={name}
          maxLength={MAP_VIEW_NAME_MAX}
          required
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <label>
        Beschreibung <span className="muted">(optional)</span>
        <textarea
          value={description}
          maxLength={MAP_VIEW_DESCRIPTION_MAX}
          rows={2}
          onChange={(event) => setDescription(event.target.value)}
        />
      </label>
      {error && (
        <p className="km-error" role="alert">
          {error.message}
        </p>
      )}
      <div className="km-view-form-actions">
        <button type="submit" className="btn sm primary" disabled={busy || name.trim() === ''}>
          {error?.retry ? 'Erneut versuchen' : submitLabel}
        </button>
        <button type="button" className="btn sm" onClick={onCancel}>
          Abbrechen
        </button>
      </div>
    </form>
  )
}

type RowMode = 'menu' | 'rename' | 'delete' | null

type RowError = Readonly<{ message: string; retry: () => void }>

type RowProps = Readonly<{
  view: MapView
  active: boolean
  eigene: EigeneAnsichten
}>

function AnsichtZeile({ view, active, eigene }: RowProps) {
  const { ansichten, onLoad, currentConfig } = eigene
  const [mode, setMode] = useState<RowMode>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<RowError | null>(null)
  const [broken, setBroken] = useState(false)

  const run = async (action: () => Promise<void>) => {
    setMode(null)
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (e) {
      setError({ message: fehlerText(e), retry: () => void run(action) })
    } finally {
      setBusy(false)
    }
  }

  const load = () => {
    setError(null)
    setBroken(!onLoad(view))
  }

  return (
    <li className="km-view">
      <div className="km-row">
        <button
          type="button"
          className={`km-view-btn${active ? ' on' : ''}`}
          aria-pressed={active}
          disabled={busy}
          onClick={load}
        >
          <span>{view.name}</span>
          {view.description && <small className="muted">{view.description}</small>}
        </button>
        <button
          type="button"
          className="km-info-btn"
          aria-label={`Aktionen für ${view.name}`}
          aria-haspopup="menu"
          aria-expanded={mode === 'menu'}
          disabled={busy}
          onClick={() => setMode(mode === 'menu' ? null : 'menu')}
        >
          ⋯
        </button>
      </div>
      {mode === 'menu' && (
        <ul className="km-view-menu" role="menu" aria-label={`Aktionen für ${view.name}`}>
          <li role="none">
            <button type="button" role="menuitem" onClick={() => setMode('rename')}>
              Umbenennen
            </button>
          </li>
          <li role="none">
            <button
              type="button"
              role="menuitem"
              onClick={() => void run(() => ansichten.overwrite(view.id, currentConfig()))}
            >
              Aktuellen Kartenstand übernehmen
            </button>
          </li>
          <li role="none">
            <button type="button" role="menuitem" onClick={() => setMode('delete')}>
              Löschen
            </button>
          </li>
        </ul>
      )}
      {mode === 'rename' && (
        <AnsichtForm
          title={`„${view.name}“ umbenennen`}
          submitLabel="Umbenennen"
          initialName={view.name}
          initialDescription={view.description ?? ''}
          onSubmit={async (name, description) => {
            await ansichten.rename(view.id, name, description)
            setMode(null)
          }}
          onCancel={() => setMode(null)}
        />
      )}
      {mode === 'delete' && (
        <div className="km-view-form" role="alertdialog" aria-label={`„${view.name}“ löschen?`}>
          <p>„{view.name}“ wirklich löschen?</p>
          <div className="km-view-form-actions">
            <button type="button" className="btn sm primary" onClick={() => void run(() => ansichten.remove(view.id))}>
              Löschen
            </button>
            <button type="button" className="btn sm" onClick={() => setMode(null)}>
              Abbrechen
            </button>
          </div>
        </div>
      )}
      {broken && (
        <p className="km-error" role="alert">
          Diese Ansicht lässt sich nicht laden, ihre gespeicherten Einstellungen sind unvollständig.
        </p>
      )}
      {error && (
        <p className="km-error" role="alert">
          {error.message}{' '}
          <button type="button" className="km-link" onClick={error.retry}>
            Erneut versuchen
          </button>
        </p>
      )}
    </li>
  )
}

function MeineAnsichtenListe({ state, eigene }: Readonly<{ state: KartenmenueState; eigene: EigeneAnsichten }>) {
  const { ansichten, currentConfig } = eigene
  const [saving, setSaving] = useState(false)

  return (
    <>
      <h3 className="km-sub">Meine Ansichten</h3>
      {ansichten.status === 'error' && (
        <p className="km-error" role="alert">
          Meine Ansichten konnten nicht geladen werden.{' '}
          <button type="button" className="km-link" onClick={ansichten.reload}>
            Erneut versuchen
          </button>
        </p>
      )}
      {(ansichten.status === 'idle' || ansichten.status === 'loading') && ansichten.views.length === 0 && <p className="muted km-hint">lädt …</p>}
      {ansichten.status === 'ready' && ansichten.views.length === 0 && (
        <p className="muted km-hint">Noch keine eigenen Ansichten.</p>
      )}
      {ansichten.views.length > 0 && (
        <ul className="km-view-list" aria-label="Meine Ansichten">
          {ansichten.views.map((view) => (
            <AnsichtZeile
              key={view.id}
              view={view}
              active={matchesConfig(state, parseConfig(view.config))}
              eigene={eigene}
            />
          ))}
        </ul>
      )}
      {saving ? (
        <AnsichtForm
          title="Aktuelle Ansicht speichern"
          submitLabel="Speichern"
          onSubmit={async (name, description) => {
            await ansichten.save(name, description, currentConfig())
            setSaving(false)
          }}
          onCancel={() => setSaving(false)}
        />
      ) : (
        <button type="button" className="btn sm km-view-save" onClick={() => setSaving(true)}>
          + Aktuelle Ansicht speichern
        </button>
      )}
    </>
  )
}

export default function AnsichtenBlock({ state, rolle, onPreset, onToggle, eigene }: Props) {
  const expanded = state.viewsExpanded
  return (
    <section className="km-group km-views">
      <button
        type="button"
        className="km-group-h"
        aria-expanded={expanded}
        aria-controls="km-views"
        onClick={onToggle}
      >
        <span className="km-chev" aria-hidden="true">{expanded ? '▾' : '▸'}</span>
        <span className="grow">Ansichten</span>
      </button>
      {expanded && (
        <div id="km-views" className="km-views-b">
          <h3 className="km-sub">Vorlagen</h3>
          <Vorlagen state={state} rolle={rolle} onPreset={onPreset} />
          {eigene && <MeineAnsichtenListe state={state} eigene={eigene} />}
        </div>
      )}
    </section>
  )
}
