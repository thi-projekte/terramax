// Regionales Marktprofil (#187): Inhalt des Profil-Panels als Kennzahlen-Kacheln, Diagramme, Tabellen,
// Vergleich zum Durchschnitt und Nachbarschafts-Heatmap, plus Übergang zum nächsten Schritt der Journey.
// Begriffe, Klassengrenzen und Farbskala folgen der Legende der Regionalen Marktanalyse (RegionalAnalysis.tsx),
// damit Karte, Popup und Profil dasselbe sagen. Vergleichswerte: alle H3-Zellen (GET /api/geo/h3/enriched),
// einmal je Sitzung geladen.
import { cellToBoundary, gridDisk } from 'h3-js'
import {
  fetchEnrichedGeoCells,
  type EnrichedGeoCell,
  type EnrichedGeoDetails
} from './enrichedGeoLayer'
import { fetchRegionalProducts } from './productGeoLayer'
import { calculateRegionalPotential } from './regionalPotential'
import { hasRole, ROLES } from './roles'
import { renderRegionAssessment } from './regionKi/regionAssessmentView'
import { buildRegionFacts } from './regionKi/regionFacts'
import type { MapLayerFacts } from './regionKi/mapLayers'
import './regionalProfile.css'

/** Was die Karte zur Zelle schon weiß (Popup, aus dem das Profil geöffnet wird). */
export type ProfilKontext = {
  /** Marktabdeckung 0–3 (Kunde, Gebiet, Fahrzeitzone) */
  abdeckung?: number | null
  /** Entfernung zum nächsten John-Deere-Händler in km */
  entfernungKm?: number | null
  /** bekannter Kunde in der Zelle */
  kunde?: boolean | null
  /** #186: was die übrigen Kartenebenen zur Zelle zeigen, erst bei Bedarf berechnet */
  karte?: () => Promise<MapLayerFacts | null>
}

// ---------- Skala wie in der Kartenlegende ----------

/** Farben der Kartenlegende (RegionalAnalysis.tsx, COLORS) */
const SKALA = ['#fce5a4', '#f6ad55', '#e76f51', '#b83280', '#7028a0']
const OHNE_DATEN = '#e5e7eb'

function klasse(wert: number, grenzen: number[]): number {
  let i = 0
  while (i < grenzen.length && wert >= grenzen[i]) i++
  return i
}

const POTENZIAL_TEXT = [
  'Sehr geringes Potenzial',
  'Geringes Potenzial',
  'Mittleres Potenzial',
  'Hohes Potenzial',
  'Sehr hohes Potenzial'
]

// ---------- Hilfen ----------

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function fmt(value: number | null, unit = '', digits = 0): string {
  if (value === null) return '–'
  const text = value.toLocaleString('de-DE', { maximumFractionDigits: digits })
  return unit ? `${text} ${unit}` : text
}

function mittel(values: number[]): number | null {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null
}

function section(parent: HTMLElement, title: string, quelle?: string): HTMLElement {
  const box = el('section', 'mp-section')
  const head = el('div', 'mp-section-head')
  head.append(el('h3', '', title))
  if (quelle) head.append(el('span', 'mp-source', quelle))
  box.append(head)
  parent.append(box)
  return box
}

function table(rows: (string | HTMLElement)[][], header?: string[]): HTMLTableElement {
  const t = el('table', 'mp-table')
  if (header) {
    const tr = el('tr')
    for (const h of header) tr.append(el('th', '', h))
    t.createTHead().append(tr)
  }
  const body = t.createTBody()
  for (const row of rows) {
    const tr = el('tr')
    row.forEach((cell, i) => {
      const td = el(i === 0 ? 'th' : 'td')
      if (i === 0) td.scope = 'row'
      td.append(cell)
      tr.append(td)
    })
    body.append(tr)
  }
  return t
}

type Balken = { label: string; value: number | null; text: string; ton?: 'muted' }

/** Horizontales Balkendiagramm, Breite relativ zum größten Wert. */
function barChart(items: Balken[]): HTMLElement {
  const chart = el('div', 'mp-bars')
  const max = Math.max(...items.map(i => i.value ?? 0), 0) || 1
  for (const item of items) {
    const row = el('div', 'mp-bar-row')
    const track = el('div', 'mp-bar-track')
    const bar = el('div', item.ton === 'muted' ? 'mp-bar muted' : 'mp-bar')
    const v = item.value ?? 0
    bar.style.width = `${Math.max((v / max) * 100, v > 0 ? 1.5 : 0)}%`
    track.append(bar)
    row.append(el('span', 'mp-bar-label', item.label), track, el('span', 'mp-bar-value', item.text))
    chart.append(row)
  }
  return chart
}

// ---------- Vergleichsbasis (alle Zellen) ----------

type Vergleichsbasis = {
  cells: Map<string, EnrichedGeoCell>
  scores: Map<string, number>
}

let basis: Promise<Vergleichsbasis> | null = null

function ladeVergleichsbasis(): Promise<Vergleichsbasis> {
  basis ??= fetchEnrichedGeoCells()
    .then(cells => ({
      cells: new Map(cells.map(c => [c.h3Index, c])),
      scores: calculateRegionalPotential(cells)
    }))
    .catch(error => {
      basis = null
      throw error
    })
  return basis
}

/** Marktpotenzial (0–100) der Zelle wie in Karte und Profil; null ohne Bewertung. Für Popup und Profil (#186). */
export function marktpotenzialDerZelle(h3Index: string): Promise<number | null> {
  return ladeVergleichsbasis().then(b => b.scores.get(h3Index) ?? null)
}

type Kennzahl = {
  key: string
  /** Bezeichnung wie in der Kennzahl-Auswahl der Karte */
  label: string
  kurz: string
  unit: string
  digits: number
  /** Klassengrenzen wie in der Kartenlegende */
  grenzen: number[]
  wert: (cell: EnrichedGeoCell, b: Vergleichsbasis) => number | null
}

const KENNZAHLEN: Kennzahl[] = [
  {
    key: 'marketPotential', label: 'Marktpotenzial (0–100 Punkte)', kurz: 'Marktpotenzial',
    unit: 'Punkte', digits: 1, grenzen: [20, 40, 60, 80],
    wert: (c, b) => b.scores.get(c.h3Index) ?? null
  },
  {
    key: 'totalAreaHa', label: 'Gesamte Agrarfläche', kurz: 'Agrarfläche',
    unit: 'ha', digits: 0, grenzen: [100, 500, 1000, 2000],
    wert: c => num(c.totalAreaHa)
  },
  {
    key: 'estimatedFarmCount', label: 'Geschätzte Hauptbetriebe', kurz: 'Hauptbetriebe',
    unit: '', digits: 0, grenzen: [10, 25, 50, 100],
    wert: c => num(c.estimatedFarmCount)
  },
  {
    key: 'syntheticTractorCount', label: 'Modellierter Traktorenbestand', kurz: 'Traktoren',
    unit: '', digits: 0, grenzen: [25, 75, 150, 300],
    wert: c => num(c.syntheticTractorCount)
  },
  {
    key: 'precisionFarmingRate', label: 'Präzisionslandwirtschaft', kurz: 'Präzisionslandwirtschaft',
    unit: '%', digits: 1, grenzen: [5, 10, 20, 35],
    wert: c => {
      const v = num(c.precisionFarmingRate)
      return v === null ? null : v * 100
    }
  }
]

const [POTENZIAL, FLAECHE, BETRIEBE] = KENNZAHLEN

type Statistik = {
  zelle: number | null
  landesSchnitt: number | null
  oesterreichSchnitt: number | null
  /** Anteil der Zellen mit kleinerem Wert (0–1) */
  anteilKleiner: number | null
}

function statistik(k: Kennzahl, h3Index: string, b: Vergleichsbasis): Statistik {
  const eigene = b.cells.get(h3Index)
  const zelle = eigene ? k.wert(eigene, b) : null
  const alle: number[] = []
  const land: number[] = []
  for (const cell of b.cells.values()) {
    const v = k.wert(cell, b)
    if (v === null) continue
    alle.push(v)
    if (eigene?.state && cell.state === eigene.state) land.push(v)
  }
  const anteilKleiner = zelle === null || !alle.length ? null : alle.filter(v => v < zelle).length / alle.length
  return { zelle, landesSchnitt: mittel(land), oesterreichSchnitt: mittel(alle), anteilKleiner }
}

function abweichungsTag(zelle: number | null, schnitt: number | null): HTMLElement | null {
  if (zelle === null || schnitt === null || schnitt === 0) return null
  const p = Math.round(((zelle - schnitt) / schnitt) * 100)
  return el('span', p > 5 ? 'tag good' : p < -5 ? 'tag warn' : 'tag', `${p > 0 ? '+' : ''}${p} % zu Ø Österreich`)
}

// ---------- Bausteine ----------

type Kachel = { label: string; wert: HTMLElement; zusatz: HTMLElement }

function kpi(label: string, wert: string, zusatz: string): Kachel {
  return { label, wert: el('span', 'v', wert), zusatz: el('span', 'd', zusatz) }
}

function kacheln(parent: HTMLElement, items: Kachel[]) {
  const grid = el('div', 'mp-kpis')
  for (const item of items) {
    const tile = el('div', 'kpi mp-kpi')
    tile.append(item.wert, el('span', 'l', item.label), item.zusatz)
    grid.append(tile)
  }
  parent.append(grid)
}

function vergleichsBlock(k: Kennzahl, s: Statistik): HTMLElement {
  const box = el('div', 'mp-compare')
  const head = el('div', 'between')
  head.append(el('span', 'strong', k.kurz))
  if (s.anteilKleiner !== null) {
    const p = Math.round(s.anteilKleiner * 100)
    head.append(el('span', p >= 50 ? 'tag good' : 'tag warn', `höher als ${p} % der Zellen`))
  }
  box.append(
    head,
    barChart([
      { label: 'Diese Zelle', value: s.zelle, text: fmt(s.zelle, k.unit, k.digits) },
      { label: 'Ø Bundesland', value: s.landesSchnitt, text: fmt(s.landesSchnitt, k.unit, k.digits), ton: 'muted' },
      { label: 'Ø Österreich', value: s.oesterreichSchnitt, text: fmt(s.oesterreichSchnitt, k.unit, k.digits), ton: 'muted' }
    ])
  )
  return box
}

const SVG_NS = 'http://www.w3.org/2000/svg'

/** Heatmap der Zelle und ihrer Nachbarn (zwei Ringe), Farben und Klassen wie in der Kartenlegende. */
function nachbarschaftsHeatmap(parent: HTMLElement, h3Index: string, b: Vergleichsbasis) {
  const wrap = el('div', 'mp-heatmap')
  const controls = el('label', 'mp-heatmap-controls small muted', 'Kennzahl')
  const select = el('select')
  for (const k of KENNZAHLEN) select.add(new Option(k.label, k.key))
  controls.append(select)

  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('class', 'mp-heatmap-svg')
  svg.setAttribute('role', 'img')
  const legende = el('div', 'mp-legend')
  const fazit = el('p', 'mp-heatmap-fazit small muted')

  const zellen = gridDisk(h3Index, 2)
  const lat0 = cellToBoundary(h3Index)[0][0]
  const kx = Math.cos((lat0 * Math.PI) / 180)
  const polygone = zellen
    .map(id => ({ id, punkte: cellToBoundary(id).map(([lat, lng]) => [lng * kx, -lat] as [number, number]) }))
    // Zentrum zuletzt, damit seine Umrandung oben liegt
    .sort((a, c) => Number(a.id === h3Index) - Number(c.id === h3Index))
  const xs = polygone.flatMap(p => p.punkte.map(q => q[0]))
  const ys = polygone.flatMap(p => p.punkte.map(q => q[1]))
  const minX = Math.min(...xs)
  const minY = Math.min(...ys)
  const breite = Math.max(...xs) - minX
  const hoehe = Math.max(...ys) - minY
  const W = 260
  const H = Math.round((W * hoehe) / breite)
  svg.setAttribute('viewBox', `-4 -4 ${W + 8} ${H + 8}`)

  function zeichne() {
    const k = KENNZAHLEN.find(x => x.key === select.value) ?? POTENZIAL
    const werte = new Map<string, number | null>()
    for (const id of zellen) {
      const cell = b.cells.get(id)
      werte.set(id, cell ? k.wert(cell, b) : null)
    }
    svg.replaceChildren()
    svg.setAttribute('aria-label', `Heatmap ${k.label}: diese Zelle und Nachbarzellen`)

    for (const p of polygone) {
      const v = werte.get(p.id) ?? null
      const zentrum = p.id === h3Index
      const poly = document.createElementNS(SVG_NS, 'polygon')
      poly.setAttribute(
        'points',
        p.punkte
          .map(([x, y]) => `${(((x - minX) / breite) * W).toFixed(1)},${(((y - minY) / hoehe) * H).toFixed(1)}`)
          .join(' ')
      )
      poly.setAttribute('fill', v === null ? OHNE_DATEN : SKALA[klasse(v, k.grenzen)])
      poly.setAttribute('stroke', zentrum ? '#15121b' : '#ffffff')
      poly.setAttribute('stroke-width', zentrum ? '3' : '1.2')
      const titel = document.createElementNS(SVG_NS, 'title')
      titel.textContent = `${zentrum ? 'Diese Zelle' : 'Nachbarzelle'}: ${v === null ? 'keine Daten' : fmt(v, k.unit, k.digits)}`
      poly.append(titel)
      svg.append(poly)
    }

    const stufen = [`unter ${fmt(k.grenzen[0])}`, ...k.grenzen.slice(0, -1).map((g, i) => `${fmt(g)}–${fmt(k.grenzen[i + 1])}`), `ab ${fmt(k.grenzen[k.grenzen.length - 1])}`]
    legende.replaceChildren(
      ...stufen.map((text, i) => {
        const item = el('span', 'mp-legend-item')
        const swatch = el('i')
        swatch.style.background = SKALA[i]
        item.append(swatch, document.createTextNode(text))
        return item
      }),
      (() => {
        const item = el('span', 'mp-legend-item')
        const swatch = el('i')
        swatch.style.background = OHNE_DATEN
        item.append(swatch, document.createTextNode('keine Daten'))
        return item
      })()
    )

    const vorhanden = [...werte.values()].filter((v): v is number => v !== null)
    const eigener = werte.get(h3Index) ?? null
    fazit.textContent =
      eigener === null
        ? 'Für diese Zelle liegt der Wert nicht vor.'
        : `Rang ${vorhanden.filter(v => v > eigener).length + 1} von ${vorhanden.length} Zellen im Umkreis – dunkel umrandet: diese Zelle.`
  }

  select.onchange = zeichne
  zeichne()
  wrap.append(controls, svg, legende, fazit)
  parent.append(wrap)
}

/** Nächster Schritt der Journey je Rolle (Ansichten per URL-Hash, wie die Seitenleiste). */
function naechsteSchritte(schliessen: () => void): HTMLElement | null {
  const schritte: { label: string; hash: string; primary?: boolean }[] = []
  if (hasRole(ROLES.SALES_PROFESSIONAL)) {
    schritte.push(
      { label: 'Besuchstour planen', hash: '#/tour', primary: true },
      { label: 'Leads ansehen', hash: '#/leads' }
    )
  }
  if (hasRole(ROLES.DEALER_PRINCIPAL)) {
    schritte.push(
      { label: 'Vertriebssteuerung', hash: '#/steuerung', primary: !schritte.length },
      { label: 'Erreichbarkeit & Händler', hash: '#/erreichbarkeit' }
    )
  }
  if (!schritte.length) return null

  const box = el('section', 'mp-section mp-next')
  const head = el('div', 'mp-section-head')
  head.append(el('h3', '', 'Nächste Schritte'))
  box.append(head)
  const row = el('div', 'row')
  for (const s of schritte) {
    const button = el('button', s.primary ? 'btn primary sm' : 'btn sm', s.label)
    button.type = 'button'
    button.onclick = () => {
      schliessen()
      window.location.hash = s.hash
    }
    row.append(button)
  }
  box.append(row)
  return box
}

// ---------- Profil ----------

export function renderRegionalProfile(
  content: HTMLElement,
  data: EnrichedGeoDetails,
  h3Index: string,
  kontext: ProfilKontext,
  schliessen: () => void
) {
  const r = data.regionalProfile
  const m = data.machineProfile
  const c = r.climate ?? {}
  const f = r.farm_estimates ?? {}

  const root = el('div', 'mp-root')
  content.append(root)

  const crops = Object.values(r.crop_categories ?? {}).sort((a, b) => b.area_ha - a.area_ha)
  const haupt = crops[0]
  const flaeche = num(r.total_recorded_area_ha)
  const betriebe = num(f.estimated_farm_count)

  // Kopfzeile: Bundesland + bekannter Kunde
  const kopf = el('div', 'row')
  kopf.append(el('span', 'tag mp-land', r.dominant_agricultural_state ?? 'Bundesland unbekannt'))
  if (kontext.kunde !== undefined && kontext.kunde !== null) {
    kopf.append(el('span', kontext.kunde ? 'tag good' : 'tag', kontext.kunde ? 'Bekannter Kunde vorhanden' : 'Kein bekannter Kunde'))
  }
  root.append(kopf)

  // Kennzahlen-Kacheln (Marktpotenzial und Vergleich werden nachgeladen)
  const potenzial = kpi('Marktpotenzial', '…', 'wird berechnet …')
  const flaecheK = kpi('Agrarfläche', fmt(flaeche, 'ha'), 'INVEKOS 2024')
  const betriebeK = kpi('Hauptbetriebe', fmt(betriebe), 'geschätzt')
  const abdeckung = num(kontext.abdeckung ?? null)
  const entfernung = num(kontext.entfernungKm ?? null)
  const abdeckungK = kpi(
    'Marktabdeckung',
    abdeckung === null ? '–' : `${fmt(abdeckung)} von 3`,
    entfernung === null ? 'Kunde · Gebiet · Fahrzeitzone' : `Nächster JD-Händler ${fmt(entfernung)} km`
  )
  kacheln(root, [potenzial, flaecheK, betriebeK, abdeckungK])

  // Potenzial & Hypothese (#186): startet, sobald das Marktpotenzial der Zelle bekannt ist
  const einschaetzung = section(root, 'Potenzial & Hypothese')
  einschaetzung.classList.add('mp-ki-section')
  const einschaetzungInhalt = el('div')
  einschaetzungInhalt.setAttribute('aria-live', 'polite')
  einschaetzung.append(einschaetzungInhalt, el('p', 'empty', 'Einschätzung wird vorbereitet …'))
  const produktDaten = fetchRegionalProducts(h3Index).catch(() => null)
  const kartenDaten = kontext.karte ? kontext.karte().catch(() => null) : Promise.resolve(null)
  const starteEinschaetzung = async (potentialScore: number | null) => {
    const [produkte, ebenen] = await Promise.all([produktDaten, kartenDaten])
    einschaetzung.querySelector(':scope > p.empty')?.remove()
    void renderRegionAssessment(
      einschaetzungInhalt,
      buildRegionFacts(data, h3Index, {
        potentialScore,
        coverage: abdeckung,
        nearestDealerKm: entfernung,
        knownCustomer: kontext.kunde ?? null
      }, produkte, ebenen)
    )
  }

  // Vergleich
  const vergleich = section(root, 'Im Vergleich')
  const vergleichLaden = el('p', 'empty', 'Vergleichswerte werden geladen …')
  vergleich.append(vergleichLaden)

  // Eigener Dashboard-Bereich für die Nachbarschafts-Heatmap
  const heatmap = section(root, 'Regionale Heatmap')
  heatmap.classList.add('mp-heatmap-section')
  const heatmapLaden = el('p', 'empty', 'Heatmap wird geladen …')
  heatmap.append(heatmapLaden)

  // Kulturstruktur
  const kultur = section(root, 'Kulturstruktur', 'INVEKOS 2024')
  if (crops.length) {
    const top = crops.slice(0, 6)
    const rest = crops.slice(6)
    const items: Balken[] = top.map(k => ({
      label: k.name,
      value: k.area_ha,
      text: `${fmt(k.area_ha, 'ha')} · ${fmt(k.area_share * 100, '%')}`
    }))
    if (rest.length) {
      const ha = rest.reduce((s, k) => s + k.area_ha, 0)
      const anteil = rest.reduce((s, k) => s + k.area_share, 0)
      items.push({ label: `Sonstige (${rest.length})`, value: ha, text: `${fmt(ha, 'ha')} · ${fmt(anteil * 100, '%')}`, ton: 'muted' })
    }
    kultur.append(barChart(items))
    if (haupt) kultur.append(el('p', 'small muted mp-note', `Hauptkultur: ${haupt.name} mit ${fmt(haupt.area_share * 100, '%')} der Fläche.`))
  } else {
    kultur.append(el('p', 'empty', 'Keine Kulturdaten für diese Zelle.'))
  }

  // Maschinenstruktur (synthetisch)
  const maschinen = section(root, 'Maschinenstruktur', 'synthetisch · Statistik Austria 2023')
  if (m) {
    maschinen.append(el('p', 'cap mp-subhead', 'Traktoren nach Leistungsklasse'))
    maschinen.append(
      barChart([
        { label: 'bis 40 kW', value: m.tractors_up_to_40_kw, text: fmt(m.tractors_up_to_40_kw) },
        { label: '41–60 kW', value: m.tractors_41_60_kw, text: fmt(m.tractors_41_60_kw) },
        { label: '61–100 kW', value: m.tractors_61_100_kw, text: fmt(m.tractors_61_100_kw) },
        { label: 'ab 101 kW', value: m.tractors_101_plus_kw, text: fmt(m.tractors_101_plus_kw) }
      ])
    )
    maschinen.append(
      table([
        ['Modellierte Betriebe', fmt(m.synthetic_farm_count)],
        ['Modellierter Traktorenbestand', fmt(m.synthetic_tractor_count)],
        ['Traktoren je Betrieb', fmt(m.tractors_per_farm, '', 2)],
        ['Betriebe mit GPS', fmt(m.gps_farms)],
        ['Präzisionslandwirtschaft', fmt(m.precision_farming_rate * 100, '%', 1)],
        ['Betriebe mit Robotik', fmt(m.robotics_farms)],
        ['Gemeinschaftliche Maschinennutzung', fmt(m.shared_machine_farms)]
      ])
    )
  } else {
    maschinen.append(el('p', 'empty', 'Für diese Zelle nicht modelliert.'))
  }

  // Gelände & Klima (Ø Österreich wird nachgeladen)
  const standort = section(root, 'Gelände & Klima', 'DGM Österreich · GeoSphere Austria')
  const standortZeilen: { label: string; wert: number | null; unit: string; digits: number; feld: keyof EnrichedGeoCell }[] = [
    { label: 'Mittlere Höhe', wert: num(r.elevation_m), unit: 'm', digits: 0, feld: 'elevationM' },
    { label: 'Mittlere Hangneigung', wert: num(r.slope_deg), unit: '°', digits: 1, feld: 'slopeDeg' },
    { label: 'Jahresmitteltemperatur', wert: num(c.mean_annual_temperature_c), unit: '°C', digits: 1, feld: 'temperatureC' },
    { label: 'Jahresniederschlag', wert: num(c.mean_annual_precipitation_mm), unit: 'mm', digits: 0, feld: 'precipitationMm' },
    { label: 'Sonnenstunden', wert: num(c.mean_annual_sunshine_hours), unit: 'h', digits: 0, feld: 'sunshineHours' }
  ]
  const schnittZellen = standortZeilen.map(() => el('span', 'muted', '…'))
  standort.append(
    table(
      standortZeilen.map((z, i) => [z.label, fmt(z.wert, z.unit, z.digits), schnittZellen[i]]),
      ['', 'Diese Zelle', 'Ø Österreich']
    )
  )

  // Betriebsstruktur
  const struktur = section(root, 'Betriebsstruktur', 'GeDaBa / BEV / INVEKOS – geschätzt')
  struktur.append(
    table([
      ['Geschätzte Hauptbetriebe', fmt(betriebe)],
      ['Bergbauernbetriebe', fmt(num(f.estimated_mountain_farm_count))],
      ['Rinderbetriebe', fmt(num(f.estimated_cattle_farm_count))],
      ['Rinderbestand', fmt(num(f.estimated_cattle_livestock_units), 'GVE')],
      ['Bewässerbare Fläche', fmt(num(f.estimated_irrigable_area_ha), 'ha')]
    ])
  )
  if (r.irrigable_area_exceeds_recorded_area) {
    struktur.append(el('p', 'hint warn mp-note', 'Der Bewässerungswert ist nur eingeschränkt plausibel (größer als die erfasste Fläche).'))
  }

  // Vergleichswerte nachladen
  ladeVergleichsbasis()
    .then(b => {
      const pot = statistik(POTENZIAL, h3Index, b)
      void starteEinschaetzung(pot.zelle)
      potenzial.wert.textContent = pot.zelle === null ? '–' : fmt(pot.zelle, '', 1)
      if (pot.zelle !== null) potenzial.wert.style.color = SKALA[Math.max(2, klasse(pot.zelle, POTENZIAL.grenzen))]
      potenzial.zusatz.textContent =
        pot.zelle === null
          ? 'Nicht bewertet'
          : `${POTENZIAL_TEXT[klasse(pot.zelle, POTENZIAL.grenzen)]} · von 100`

      const fl = statistik(FLAECHE, h3Index, b)
      const be = statistik(BETRIEBE, h3Index, b)
      const flTag = abweichungsTag(fl.zelle, fl.oesterreichSchnitt)
      const beTag = abweichungsTag(be.zelle, be.oesterreichSchnitt)
      if (flTag) flaecheK.zusatz.replaceChildren(flTag)
      if (beTag) betriebeK.zusatz.replaceChildren(beTag)

      vergleichLaden.remove()
      if (pot.zelle === null && fl.zelle === null && be.zelle === null) {
        vergleich.append(el('p', 'empty', 'Für diese Zelle liegen keine vergleichbaren Werte vor.'))
      } else {
        vergleich.append(vergleichsBlock(POTENZIAL, pot), vergleichsBlock(FLAECHE, fl), vergleichsBlock(BETRIEBE, be))
      }
      heatmapLaden.remove()
      nachbarschaftsHeatmap(heatmap, h3Index, b)

      standortZeilen.forEach((z, i) => {
        const werte: number[] = []
        for (const cell of b.cells.values()) {
          const v = num(cell[z.feld])
          if (v !== null) werte.push(v)
        }
        schnittZellen[i].textContent = fmt(mittel(werte), z.unit, z.digits)
      })
    })
    .catch(() => {
      void starteEinschaetzung(null)
      potenzial.wert.textContent = '–'
      potenzial.zusatz.textContent = 'nicht verfügbar'
      vergleichLaden.textContent = 'Vergleichswerte konnten nicht geladen werden.'
      heatmapLaden.textContent = 'Heatmap konnte nicht geladen werden.'
      schnittZellen.forEach(s => (s.textContent = '–'))
    })

  // Nächste Schritte und Quellen hängt der Aufrufer nach den Produktempfehlungen an
  const quellen = el(
    'p',
    'mp-sources',
    'Quellen: INVEKOS 2024, GeDaBa, BEV, Digitales Geländemodell Österreich, GeoSphere Austria 2015–2024. ' +
      'Maschinendaten sind synthetische Schätzungen (NVIDIA Data Designer / Statistik Austria 2023), keine realen Bestände. ' +
      'Konfidenz: niedrig · Modell- und Testdaten.'
  )
  return { schritte: naechsteSchritte(schliessen), quellen }
}
