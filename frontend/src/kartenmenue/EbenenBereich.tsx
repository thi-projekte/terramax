import { useState, type CSSProperties } from 'react'
import {
  GROUP_IDS,
  GROUP_LABELS,
  layersOfGroup,
  type GroupId,
  type LayerDef,
  type LayerKey,
  type LegendEntry
} from './layerCatalog'
import { activePreset, PRESETS, type KartenmenueState, type PresetId } from './menuState'

export type LayerHints = Partial<Record<LayerKey, string>>

type Props = Readonly<{
  state: KartenmenueState
  hints?: LayerHints
  /** Ebenen, die es in dieser Ansicht nicht gibt */
  hiddenLayers?: readonly LayerKey[]
  onToggleLayer: (key: LayerKey, visible: boolean) => void
  onPreset: (id: PresetId) => void
  onToggleGroup: (group: GroupId) => void
}>

/** Viertelkreise in den Farben, z. B. für Gebiete mit eigener Farbe je Verkäufer */
function pieOf(colors: readonly string[]): string {
  const step = 100 / colors.length
  return `conic-gradient(${colors.map((color, i) => `${color} ${i * step}% ${(i + 1) * step}%`).join(', ')})`
}

function swatchStyle(entry: Pick<LegendEntry, 'color' | 'shape' | 'colors'>): CSSProperties {
  if (entry.shape === 'text') return { color: entry.color }
  if (entry.shape === 'multi' && entry.colors?.length) return { background: pieOf(entry.colors) }
  return { background: entry.color }
}

function Swatch({ entry }: Readonly<{ entry: Pick<LegendEntry, 'color' | 'shape' | 'colors'> }>) {
  return (
    <span className={`km-swatch ${entry.shape}`} style={swatchStyle(entry)} aria-hidden="true">
      {entry.shape === 'text' ? 'Aa' : null}
    </span>
  )
}

function LayerInfo({ def }: Readonly<{ def: LayerDef }>) {
  const stand = def.asOf ? `, Stand: ${def.asOf}` : ''
  return (
    <div className="km-info" id={`km-info-${def.key}`}>
      <p>{def.description}</p>
      <ul className="km-legend" aria-label={`Legende ${def.label}`}>
        {def.legend.map((entry) => (
          <li key={entry.label}>
            <Swatch entry={entry} />
            {entry.label}
          </li>
        ))}
      </ul>
      <p className="km-source">
        {def.sampleData && <span className="tag">Beispieldaten</span>} Quelle: {def.source}
        {stand}
      </p>
    </div>
  )
}

type RowProps = Readonly<{
  def: LayerDef
  checked: boolean
  hint?: string
  infoOpen: boolean
  onToggle: (visible: boolean) => void
  onInfo: () => void
}>

function LayerRow({ def, checked, hint, infoOpen, onToggle, onInfo }: RowProps) {
  return (
    <li className="km-layer">
      <div className="km-row">
        <label>
          <input type="checkbox" checked={checked} onChange={(event) => onToggle(event.target.checked)} />
          <Swatch entry={def.legend[0]} />
          <span>
            {def.label}
            {hint && (
              <>
                {' '}
                <small className="muted">({hint})</small>
              </>
            )}
          </span>
        </label>
        <button
          type="button"
          className="km-info-btn"
          aria-expanded={infoOpen}
          aria-controls={`km-info-${def.key}`}
          aria-label={`Erklärung zu ${def.label}`}
          onClick={onInfo}
        >
          ⓘ
        </button>
      </div>
      {infoOpen && <LayerInfo def={def} />}
    </li>
  )
}

function Presets({ state, onPreset }: Readonly<Pick<Props, 'state' | 'onPreset'>>) {
  const active = activePreset(state)
  return (
    <div className="km-presets" role="group" aria-label="Vordefinierte Ansichten">
      {PRESETS.map((preset) => (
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

export default function EbenenBereich({ state, hints = {}, hiddenLayers = [], onToggleLayer, onPreset, onToggleGroup }: Props) {
  const [info, setInfo] = useState<LayerKey | null>(null)

  return (
    <>
      <Presets state={state} onPreset={onPreset} />
      {GROUP_IDS.map((group) => {
        const layers = layersOfGroup(group).filter((def) => !hiddenLayers.includes(def.key))
        if (layers.length === 0) return null
        const visible = layers.filter((def) => state.layers[def.key]).length
        const expanded = state.expandedGroups.includes(group)
        return (
          <section key={group} className="km-group">
            <button
              type="button"
              className="km-group-h"
              aria-expanded={expanded}
              aria-controls={`km-group-${group}`}
              onClick={() => onToggleGroup(group)}
            >
              <span className="km-chev" aria-hidden="true">{expanded ? '▾' : '▸'}</span>
              <span className="grow">{GROUP_LABELS[group]}</span>
              <span className="muted" aria-hidden="true">({visible}/{layers.length})</span>
              <span className="km-sr">{`, ${visible} von ${layers.length} sichtbar`}</span>
            </button>
            {expanded && (
              <ul id={`km-group-${group}`} className="km-layers">
                {layers.map((def) => (
                  <LayerRow
                    key={def.key}
                    def={def}
                    checked={state.layers[def.key]}
                    hint={hints[def.key]}
                    infoOpen={info === def.key}
                    onToggle={(checked) => onToggleLayer(def.key, checked)}
                    onInfo={() => setInfo(info === def.key ? null : def.key)}
                  />
                ))}
              </ul>
            )}
          </section>
        )
      })}
      <p className="km-attribution">Datenquellen: OpenStreetMap-Mitwirkende (ODbL), Firmenwebseiten</p>
    </>
  )
}
