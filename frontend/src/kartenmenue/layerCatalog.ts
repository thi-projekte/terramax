// Katalog aller Kartenebenen für das Kartenmenü (#185): reine Daten, ohne Aufrufe an Mapbox.
// Die Keys sind stabil, weil sie im localStorage, in benannten Ansichten (#188) und im MCP (#189) stehen.

import { CATEGORY_STYLE, locationLayerIds, type LocationCategory } from '../locationLayer'
import { CUSTOMER_COLORS } from '../customerLayers'
import { WHITE_SPOT_COLORS, WHITE_SPOT_MIN_POINTS } from '../whiteSpotLayers'
import { LEAD_STATUS_COLORS } from '../leadLayerData'
import { COVERAGE_COLORS } from '../coverageStyle'
import { MARKET_GRID_COLORS } from '../marketGridStyle'
import { TERRITORY_LEGEND_COLORS } from '../territoryLayers'
import { DATENQUELLEN } from '../konfidenz/datenquellen'
import { STATUS_LABEL } from '../ui/format'

export const GROUP_IDS = ['gebiete', 'kundenLeads', 'potenzial', 'wettbewerb', 'erreichbarkeit'] as const
export type GroupId = (typeof GROUP_IDS)[number]

export const GROUP_LABELS: Readonly<Record<GroupId, string>> = {
  gebiete: 'Gebiete',
  kundenLeads: 'Kunden & Leads',
  potenzial: 'Analyse & Potenzial',
  wettbewerb: 'Wettbewerb & Händler',
  erreichbarkeit: 'Erreichbarkeit'
}

export const LAYER_KEYS = [
  'territories',
  'customers',
  'leads',
  'leadsLost',
  'whiteSpots',
  'marketGrid',
  'competitor',
  'mixedCompetitor',
  'johnDeere',
  'isochrones',
  'coverageGaps'
] as const
export type LayerKey = (typeof LAYER_KEYS)[number]

/** multi: Fläche in mehreren Farben (colors), text: Beschriftung auf der Karte („Aa“ in color) */
export type LegendShape = 'circle' | 'square' | 'line' | 'multi' | 'text'

export type LegendEntry = Readonly<{
  /** Farbe des Symbols; bei multi die erste der Farben */
  color: string
  shape: LegendShape
  label: string
  /** nur bei multi */
  colors?: readonly string[]
}>

export type LayerDef = Readonly<{
  key: LayerKey
  group: GroupId
  label: string
  /** Was man sieht und wofür man es nutzt */
  description: string
  source: string
  asOf?: string
  /** true bei fiktiven, synthetischen oder Beispieldaten */
  sampleData?: boolean
  legend: readonly LegendEntry[]
  /** Mapbox-Layer, die der Schalter ein- und ausblendet */
  layerIds: readonly string[]
  /** Händlerstandorte: Kategorie für setCategoryVisible */
  locationCategory?: LocationCategory
  defaultVisible: boolean
}>

const OSM_UND_WEB = 'OpenStreetMap-Mitwirkende (ODbL) und Firmenwebseiten, teils KI-gestützt recherchiert'
const ABRUF_JE_STANDORT = 'Abrufdatum je Standort im Popup'

function locationLayer(
  key: LayerKey,
  category: LocationCategory,
  description: string,
  extra: Partial<Pick<LayerDef, 'source' | 'asOf' | 'sampleData' | 'legend' | 'layerIds'>> = {}
): LayerDef {
  const { color, label } = CATEGORY_STYLE[category]
  return {
    key,
    group: 'wettbewerb',
    label,
    description,
    source: extra.source ?? OSM_UND_WEB,
    asOf: extra.asOf ?? ABRUF_JE_STANDORT,
    sampleData: extra.sampleData,
    legend: [
      { color, shape: 'circle', label: `${label}: Standort` },
      { color, shape: 'circle', label: 'Großer Kreis mit Zahl: mehrere Standorte, Klick zoomt hinein' },
      ...(extra.legend ?? [])
    ],
    layerIds: [...locationLayerIds(category), ...(extra.layerIds ?? [])],
    locationCategory: category,
    defaultVisible: true
  }
}

export const LAYER_CATALOG: readonly LayerDef[] = [
  {
    key: 'territories',
    group: 'gebiete',
    label: 'Vertriebsgebiete',
    description:
      'Gebiete der Außendienstmitarbeiter als farbige Flächen, jeder Verkäufer hat eine eigene Farbe. ' +
      'Die weiße Beschriftung in der Fläche ist der Name des zuständigen Verkäufers, kein Kunde. ' +
      'Zeigt, wer wo zuständig ist und welcher Standort das Gebiet betreut.',
    source: 'Fiktive Gebietszuschnitte (Beispieldaten)',
    sampleData: true,
    legend: [
      {
        color: TERRITORY_LEGEND_COLORS[0],
        colors: TERRITORY_LEGEND_COLORS,
        shape: 'multi',
        label: 'Gebietsfläche, Farbe je Verkäufer'
      },
      { color: TERRITORY_LEGEND_COLORS[0], shape: 'line', label: 'Gebietsgrenze in der Farbe des Gebiets' },
      { color: '#ffffff', shape: 'text', label: 'Beschriftung: zuständiger Verkäufer' }
    ],
    layerIds: ['territories-fill', 'territories-lines', 'territories-labels'],
    defaultVisible: true
  },
  {
    key: 'customers',
    group: 'kundenLeads',
    label: 'Kunden',
    description:
      'Bestehende Kunden als Punkte, dazu gelb die H3-Zellen, in denen mindestens ein Kunde liegt. ' +
      'Klick auf einen Punkt öffnet den Kunden.',
    source: DATENQUELLEN.crmTestkunden.name,
    sampleData: true,
    legend: [
      { color: CUSTOMER_COLORS.pointStroke, shape: 'circle', label: 'Kunde' },
      { color: CUSTOMER_COLORS.cell, shape: 'square', label: 'Zelle mit Kunden' },
      { color: COVERAGE_COLORS.gap, shape: 'circle', label: 'Kunde außerhalb der Fahrzeitzonen (nur Bereich Fahrzeit)' }
    ],
    layerIds: ['customer-cells-fill', 'customer-cells-lines', 'customers-circles', 'ticket19-customer-points'],
    defaultVisible: true
  },
  {
    key: 'leads',
    group: 'kundenLeads',
    label: 'Leads',
    description:
      'Offene und qualifizierte Leads als Pins, ein Pin je Betrieb. ' +
      'Klick öffnet Status, Follow-up und „Lead öffnen“. Leads ohne Adresse haben keinen Pin.',
    source: 'TerraMax-Leads (Messe, Visitenkarte, Telefon …)',
    asOf: 'aktuell beim Laden der Karte',
    legend: [
      { color: LEAD_STATUS_COLORS.LEAD, shape: 'circle', label: STATUS_LABEL.LEAD },
      { color: LEAD_STATUS_COLORS.QUALIFIED, shape: 'circle', label: STATUS_LABEL.QUALIFIED }
    ],
    layerIds: ['leads-circles'],
    defaultVisible: true
  },
  {
    key: 'leadsLost',
    group: 'kundenLeads',
    label: 'Verlorene Leads',
    description: 'Leads mit Status „verloren“. Hilft zu sehen, wo schon Kontakt bestand und es nicht geklappt hat.',
    source: 'TerraMax-Leads',
    asOf: 'aktuell beim Laden der Karte',
    legend: [{ color: LEAD_STATUS_COLORS.LOST, shape: 'circle', label: STATUS_LABEL.LOST }],
    layerIds: ['leads-lost-circles'],
    defaultVisible: false
  },
  {
    key: 'whiteSpots',
    group: 'potenzial',
    label: 'Potenzielle Marktlücken',
    description:
      `Rasterzellen mit Potenzial-Score ab ${WHITE_SPOT_MIN_POINTS}, ohne eigenen Kunden in der Zelle ` +
      'und höchstens einfach abgedeckt (Kunde, Vertriebsgebiet oder Fahrzeitzone). ' +
      'Mit gewählter Kultur im Bereich Analyse gilt der kulturbezogene Score. ' +
      'Zusätzlich blinken die Top-10-Empfehlungen.',
    source: `${DATENQUELLEN.invekosGesamt.name}; Score aus Agrarfläche und Händlerentfernung (Modell)`,
    asOf: '2024',
    legend: [
      { color: WHITE_SPOT_COLORS.fill, shape: 'square', label: `Marktlücke (Score ab ${WHITE_SPOT_MIN_POINTS})` },
      { color: WHITE_SPOT_COLORS.line, shape: 'line', label: 'Rand der Marktlücke (gestrichelt)' },
      { color: '#000000', shape: 'square', label: 'Top-10-Empfehlung (blinkt)' }
    ],
    layerIds: ['white-spots-fill', 'white-spots-lines'],
    defaultVisible: false
  },
  {
    key: 'marketGrid',
    group: 'potenzial',
    label: 'Marktraster',
    description:
      'H3-Rasterzellen eingefärbt nach Agrarfläche bzw. der im Bereich Analyse gewählten Kennzahl, ' +
      'je dunkler, desto höher der Wert. Klick auf eine Zelle zeigt Agrarfläche, Datenquelle und Marktpotenzial. ' +
      'Wählt man im Bereich Analyse eine Kennzahl, wird das Raster eingeblendet.',
    source: DATENQUELLEN.invekosGesamt.name,
    asOf: '2024',
    legend: [
      {
        color: MARKET_GRID_COLORS.scale[0],
        colors: MARKET_GRID_COLORS.scale,
        shape: 'multi',
        label: 'Zelle, Farbe von niedrig (hell) bis hoch (dunkel)'
      },
      { color: MARKET_GRID_COLORS.unknown, shape: 'square', label: 'Zelle ohne Wert' },
      { color: MARKET_GRID_COLORS.line, shape: 'line', label: 'Zellgrenze' }
    ],
    layerIds: ['h3-fill', 'h3-lines'],
    defaultVisible: true
  },
  locationLayer(
    'competitor',
    'competitor',
    'Händler anderer Marken. Zeigt, wo der Wettbewerb vor Ort ist. Klick zeigt Marken, Adresse und Quelle.'
  ),
  locationLayer(
    'mixedCompetitor',
    'mixed_competitor',
    'Händler mit mehreren Marken oder ohne bekannte Marke. Können Wettbewerb oder Partner sein.'
  ),
  locationLayer(
    'johnDeere',
    'john_deere',
    'Eigene John-Deere-Standorte. Von diesen Standorten aus wird auch die Fahrzeitabdeckung berechnet (blaue Punkte).',
    {
      source: DATENQUELLEN.johnDeereStandorte.name,
      sampleData: true,
      legend: [{ color: COVERAGE_COLORS.site, shape: 'circle', label: 'Standort der Fahrzeitberechnung' }],
      layerIds: ['ticket19-sites-points']
    }
  ),
  {
    key: 'isochrones',
    group: 'erreichbarkeit',
    label: 'Fahrzeitzonen (60 Min.)',
    description:
      'Gebiet, das von den John-Deere-Standorten in 60 Minuten mit dem Auto erreichbar ist (Fläche und Grenze). ' +
      'Die roten Versorgungslücken sind eine eigene Ebene.',
    source: DATENQUELLEN.mapboxFahrzeit.name,
    asOf: 'beim Laden der Karte berechnet',
    legend: [
      { color: COVERAGE_COLORS.zone, shape: 'square', label: 'In 60 Min. erreichbar' },
      { color: COVERAGE_COLORS.border, shape: 'line', label: 'Grenze der Fahrzeitzone' }
    ],
    layerIds: ['ticket19-isochrones', 'ticket19-borders'],
    defaultVisible: false
  },
  {
    key: 'coverageGaps',
    group: 'erreichbarkeit',
    label: 'Versorgungslücken (außerhalb 60 Min.)',
    description:
      'H3-Rasterzellen, deren Mittelpunkt in keiner 60-Minuten-Fahrzeitzone eines John-Deere-Standorts liegt. ' +
      'Die Zuordnung über den Zellmittelpunkt ist eine Näherung, keine exakte Verschneidung. ' +
      'Ein Teststandort aus der Standortsimulation wird mitgerechnet, die Lücken werden dann neu bestimmt.',
    source: DATENQUELLEN.mapboxFahrzeit.name,
    asOf: 'beim Laden der Karte berechnet',
    legend: [{ color: COVERAGE_COLORS.gap, shape: 'square', label: 'Zelle außerhalb von 60 Min. Fahrzeit' }],
    layerIds: ['ticket19-gap-fill'],
    defaultVisible: true
  }
]

export function layerDef(key: LayerKey): LayerDef {
  const def = LAYER_CATALOG.find((layer) => layer.key === key)
  if (!def) throw new Error(`Unbekannte Kartenebene: ${key}`)
  return def
}

export function layersOfGroup(group: GroupId): LayerDef[] {
  return LAYER_CATALOG.filter((layer) => layer.group === group)
}
