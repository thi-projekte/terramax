import {
  setBusinessAnalysis
} from './businessAnalysisState'
import BusinessHypothesisPanel from './BusinessHypothesisPanel'
import {
  setActiveCropCategory
} from './activeCropCategory'
import {
  fetchJohnDeereProducts,
  fetchProductPotential,
  type JohnDeereProduct,
  type ProductPotentialCell
} from './productGeoLayer'
import { setProductAnalysis } from './productAnalysisState'
import { calculateCropPotential } from './cropPotential'
import { setCropAnalysis } from './cropAnalysisState'
import { useEffect, useRef, useState } from 'react'
import type { AnalysisSelection } from './kartenmenue/menuState'
import type {
  Map as MapboxMap,
  ExpressionSpecification
} from 'mapbox-gl'

import {
  fetchEnrichedGeoCells,
  fetchCropTypes,
  fetchCropAreas,
  type EnrichedGeoCell
} from './enrichedGeoLayer'

import {
  calculateRegionalPotential
} from './regionalPotential'

import { MARKET_GRID_COLORS } from './marketGridStyle'

const COLORS = MARKET_GRID_COLORS.scale

const UNKNOWN = MARKET_GRID_COLORS.unknown
const ZERO = '#e5e7eb'

const AGRAR = 'INVEKOS 2024'
const FARM = 'GeDaBa / BEV / INVEKOS – geschätzt'
const MACHINE = 'Synthetisches Modell / Statistik Austria 2023'
const CLIMATE = 'GeoSphere Austria 2015–2024'
const TERRAIN = 'Digitales Geländemodell Österreich'

type MetricConfig = {
  label: string
  limits: number[]
  unit: string
  source: string
}

function config(
  label: string,
  limits: number[],
  unit: string,
  source: string
): MetricConfig {
  return { label, limits, unit, source }
}

const METRICS = {
  productPotential: config(
    'Produktpotenzial (0–100 Punkte)',
    [20, 40, 60, 80], 'Punkte',
    'NVIDIA Data Designer / Python – synthetisch'
  ),

  productFarmCount: config(
    'Synthetisch zugeordnete Betriebe',
    [2, 5, 15, 30], 'Betriebe',
    'NVIDIA Data Designer / Python – synthetisch'
  ),

  marketPotential: config(
    'Marktpotenzial (0–100 Punkte)',
    [20, 40, 60, 80], 'Punkte',
    'INVEKOS / GeDaBa / synthetisches Maschinenmodell'
  ),

  totalAreaHa: config(
    'Gesamte Agrarfläche',
    [100, 500, 1000, 2000], 'ha', AGRAR
  ),

  cropCategory: config(
    'Kulturkategorien',
    [1, 10, 50, 200], 'ha', AGRAR
  ),

  cropType: config(
    'Einzelne Kulturarten',
    [1, 10, 50, 200], 'ha', AGRAR
  ),

  estimatedFarmCount: config(
    'Geschätzte Hauptbetriebe',
    [10, 25, 50, 100], 'Betriebe', FARM
  ),

  agriculturalFarmCount: config(
    'Landwirtschaftliche Betriebe',
    [10, 25, 50, 100], 'Betriebe', FARM
  ),

  mountainFarmCount: config(
    'Bergbauernbetriebe',
    [5, 15, 30, 60], 'Betriebe', FARM
  ),

  cattleFarmCount: config(
    'Rinderbetriebe',
    [5, 15, 30, 60], 'Betriebe', FARM
  ),

  cattleLivestockUnits: config(
    'Rinderbestand',
    [50, 200, 500, 1000], 'GVE', FARM
  ),

  areaPerFarmHa: config(
    'Erfasste Agrarfläche je Hauptbetrieb',
    [10, 25, 50, 100], 'ha/Betrieb', FARM
  ),

  syntheticTractorCount: config(
    'Modellierter Traktorenbestand',
    [25, 75, 150, 300], 'Traktoren', MACHINE
  ),

  tractorsPerFarm: config(
    'Traktoren je Betrieb',
    [1, 2, 3, 4], 'Traktoren', MACHINE
  ),

  tractorsUpTo40Kw: config(
    'Traktoren bis 40 kW',
    [5, 20, 50, 100], 'Traktoren', MACHINE
  ),

  tractors41To60Kw: config(
    'Traktoren 41–60 kW',
    [5, 20, 50, 100], 'Traktoren', MACHINE
  ),

  tractors61To100Kw: config(
    'Traktoren 61–100 kW',
    [5, 20, 50, 100], 'Traktoren', MACHINE
  ),

  tractors101PlusKw: config(
    'Traktoren ab 101 kW',
    [2, 10, 25, 50], 'Traktoren', MACHINE
  ),

  precisionFarmingRate: config(
    'Präzisionslandwirtschaft',
    [5, 10, 20, 35], '%', MACHINE
  ),

  gpsFarms: config(
    'Betriebe mit GPS',
    [2, 5, 10, 20], 'Betriebe', MACHINE
  ),

  roboticsFarms: config(
    'Betriebe mit Robotik',
    [1, 3, 5, 10], 'Betriebe', MACHINE
  ),

  variableRateFarms: config(
    'Variable Ausbringung',
    [1, 3, 10, 20], 'Betriebe', MACHINE
  ),

  sharedMachineFarms: config(
    'Gemeinschaftliche Maschinennutzung',
    [5, 15, 30, 60], 'Betriebe', MACHINE
  ),

  externalTractorFarms: config(
    'Externe Traktornutzung',
    [5, 10, 20, 40], 'Betriebe', MACHINE
  ),

  slopeDeg: config(
    'Mittlere Hangneigung',
    [5, 10, 20, 30], '°', TERRAIN
  ),

  elevationM: config(
    'Mittlere Höhenlage',
    [300, 600, 1000, 1800], 'm', TERRAIN
  ),

  temperatureC: config(
    'Jahresmitteltemperatur',
    [2, 5, 8, 11], '°C', CLIMATE
  ),

  precipitationMm: config(
    'Jahresniederschlag',
    [600, 900, 1200, 1600], 'mm', CLIMATE
  ),

  sunshineHours: config(
    'Jährliche Sonnenstunden',
    [1400, 1600, 1800, 2000], 'h', CLIMATE
  ),

  vegetationTemperatureC: config(
    'Temperatur der Vegetationsperiode',
    [5, 10, 15, 18], '°C', CLIMATE
  ),

  vegetationPrecipitationMm: config(
    'Niederschlag der Vegetationsperiode',
    [300, 500, 700, 1000], 'mm', CLIMATE
  ),

  vegetationSunshineHours: config(
    'Sonnenstunden der Vegetationsperiode',
    [700, 1000, 1300, 1600], 'h', CLIMATE
  ),

  irrigableAreaHa: config(
    'Geschätzte bewässerbare Fläche',
    [5, 20, 50, 150], 'ha', FARM
  )
}

type Metric = keyof typeof METRICS

function isMetric(value: string): value is Metric {
  return Object.hasOwn(METRICS, value)
}

const GROUPS: Record<string, Metric[]> = {
  'Produktpotenzial – John Deere': [
    'productPotential',
    'productFarmCount'
  ],

  'Marktpotenzial': [
    'marketPotential'
  ],

  'Agrarstruktur': [
    'totalAreaHa',
    'cropCategory',
    'cropType'
  ],

  'Betriebsstruktur': [
    'estimatedFarmCount',
    'agriculturalFarmCount',
    'mountainFarmCount',
    'cattleFarmCount',
    'cattleLivestockUnits',
    'areaPerFarmHa'
  ],

  'Maschinenstruktur – synthetisch': [
    'syntheticTractorCount',
    'tractorsPerFarm',
    'tractorsUpTo40Kw',
    'tractors41To60Kw',
    'tractors61To100Kw',
    'tractors101PlusKw',
    'precisionFarmingRate',
    'gpsFarms',
    'roboticsFarms',
    'variableRateFarms',
    'sharedMachineFarms',
    'externalTractorFarms'
  ],

  'Gelände': [
    'elevationM',
    'slopeDeg'
  ],

  'Klima und Bewässerung': [
    'temperatureC',
    'precipitationMm',
    'sunshineHours',
    'vegetationTemperatureC',
    'vegetationPrecipitationMm',
    'vegetationSunshineHours',
    'irrigableAreaHa'
  ]
}

type Props = Readonly<{
  mapRef: { current: MapboxMap | null }
  /** Gespeicherte Auswahl (#185); wird einmal angewendet, sobald `h3-fill` geladen ist */
  initialAnalysis?: AnalysisSelection | null
  /** Meldet die Auswahl nach erfolgreichem Laden */
  onAnalysisChange?: (analysis: AnalysisSelection) => void
  /** Im Kartenmenü ohne eigenes Aufklappen und ohne eigene Überschrift */
  embedded?: boolean
}>

// Farben mit var(--km-…, alter Wert): im dunklen Kartenmenü (#185) greifen dessen Farben, sonst wie bisher
const selectStyle = {
  width: '100%',
  padding: 8,
  marginTop: 5,
  marginBottom: 8,
  borderRadius: 6,
  border: '1px solid var(--km-field-border, #ccc)',
  background: 'var(--km-field-bg, #fff)',
  color: 'var(--km-ink, #222)',
  fontSize: 12
}

export default function RegionalAnalysis({ mapRef, initialAnalysis = null, onAnalysisChange, embedded = false }: Props) {
  const [metric, setMetric] =
    useState<Metric>('marketPotential')

  const [cells, setCells] =
    useState<EnrichedGeoCell[] | null>(null)

  const [categories, setCategories] =
    useState<Record<string, string>>({})

  const [cropTypes, setCropTypes] =
    useState<string[]>([])

  const [selectedCrop, setSelectedCrop] =
    useState('')

  const [products, setProducts] =
    useState<JohnDeereProduct[]>([])

  const [selectedSeries, setSelectedSeries] =
    useState('')

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [selectedValueCount, setSelectedValueCount] =
    useState<number | null>(null)

  const group = Object.keys(GROUPS).find(
    key => GROUPS[key].includes(metric)
  ) ?? 'Marktpotenzial'

  // Nach dem Unmount (z. B. Zurücksetzen im Kartenmenü) darf ein noch laufendes Laden nichts mehr ändern
  const mounted = useRef(true)
  const initialRef = useRef(initialAnalysis)
  const onChangeRef = useRef(onAnalysisChange)
  useEffect(() => {
    onChangeRef.current = onAnalysisChange
  }, [onAnalysisChange])

  async function changeMetric(
    next: Metric,
    requestedCrop = '',
    requestedSeries = ''
  ) {
    const map = mapRef.current

    if (!map || !map.getLayer('h3-fill')) {
      setError('Die Karte wird noch geladen.')
      return
    }

    setLoading(true)
    setError(null)

    try {
      const data = cells ?? await fetchEnrichedGeoCells()
      setCells(data)

      const categoryMap: Record<string, string> = {}

      for (const cell of data) {
        for (const [key, crop] of Object.entries(
          cell.cropCategories ?? {}
        )) {
          categoryMap[key] = crop.name
        }
      }

      setCategories(categoryMap)

      let crop = requestedCrop
      let cropAreas = new Map<string, number>()

      if (next === 'cropCategory') {
        crop = crop || (
          categoryMap.cereals
            ? 'cereals'
            : Object.keys(categoryMap)[0]
        )

        if (!crop) {
          throw new Error('Keine Kulturkategorien verfügbar.')
        }
      }

      if (next === 'cropType') {
        const types = cropTypes.length
          ? cropTypes
          : await fetchCropTypes()

        setCropTypes(types)

        crop = crop || types[0]

        if (!crop) {
          throw new Error('Keine Kulturarten verfügbar.')
        }

        const areas = await fetchCropAreas(crop)

        cropAreas = new Map(
          areas.map(a => [a.h3Index, a.areaHa])
        )
      }

      const isProductMetric =
        next === 'productPotential' ||
        next === 'productFarmCount'

      let series = selectedSeries

      const productCells =
        new Map<string, ProductPotentialCell>()

      if (isProductMetric) {
        const catalog = products.length
          ? products
          : await fetchJohnDeereProducts()

        if (!catalog.length) {
          throw new Error('Kein Produktkatalog verfügbar.')
        }

        setProducts(catalog)

        // Bestehende Ansichten mit der Baureihe im crop-Feld bleiben kompatibel.
        const legacySeries = !requestedSeries && catalog.some(p => p.series === requestedCrop)
          ? requestedCrop
          : ''

        series = requestedSeries || legacySeries || selectedSeries || '5ML'

        crop = legacySeries ? '' : requestedCrop

        if (crop && !Object.hasOwn(categoryMap, crop)) {
          throw new Error('Unbekannte Kulturkategorie.')
        }

        if (!catalog.some(p => p.series === series)) {
          series = catalog[0].series
        }

        const potential = await fetchProductPotential(series)

        for (const cell of potential) {
          productCells.set(cell.h3Index, cell)
        }
      }

      // Produktpotenzial auf Zellen mit erfasstem Anbau beschränken.
      // Der vorhandene Produkt-Score selbst bleibt unverändert.
      if (isProductMetric && crop) {
        const matchingCells = new Set(
          data.filter(cell =>
            cell.hasCropData &&
            (cell.cropCategories?.[crop]?.area_ha ?? 0) > 0
          ).map(cell => cell.h3Index)
        )

        for (const h3Index of productCells.keys()) {
          if (!matchingCells.has(h3Index)) {
            productCells.delete(h3Index)
          }
        }
      }

      const scores = next === 'marketPotential'
        ? calculateRegionalPotential(data)
        : new Map<string, number>()

      const cfg = METRICS[next]

      const expression: unknown[] = [
        'match', ['get', 'h3Index']
      ]

      let validCount = 0

      const regionalValues =
        new Map<string, number>()



      for (const cell of data) {
        let raw: number | null | undefined

        if (isProductMetric) {
          if (crop) {
            if (!cell.hasCropData || !cell.cropCategories) {
              continue
            }

            if ((cell.cropCategories[crop]?.area_ha ?? 0) <= 0) {
              expression.push(cell.h3Index, 'rgba(0,0,0,0)')
              continue
            }
          }

          const product = productCells.get(cell.h3Index)

          raw = next === 'productPotential'
            ? product?.productPotentialScore
            : product?.syntheticFarmCount

        } else if (next === 'marketPotential') {
          raw = scores.get(cell.h3Index)

        } else if (next === 'cropCategory') {
          raw = cell.hasCropData && cell.cropCategories
            ? cell.cropCategories[crop]?.area_ha ?? 0
            : null

        } else if (next === 'cropType') {
          raw = cell.hasCropData
            ? cropAreas.get(cell.h3Index) ?? 0
            : null

        } else {
          raw = cell[next]
        }

        if (typeof raw !== 'number' ||
            !Number.isFinite(raw)) {
          continue
        }

        const value = next === 'precisionFarmingRate'
          ? raw * 100
          : raw

        regionalValues.set(cell.h3Index, value)



        const isCrop =
          next === 'cropCategory' || next === 'cropType'

        if ((isCrop || isProductMetric) && value === 0) {
          expression.push(cell.h3Index, ZERO)
          continue
        }

        validCount++

        const index = cfg.limits.filter(
          limit => value >= limit
        ).length

        expression.push(cell.h3Index, COLORS[index])
      }

      if (mapRef.current !== map || !mounted.current) return

      if (expression.length === 2) {
        map.setPaintProperty(
          'h3-fill', 'fill-color', UNKNOWN
        )
      } else {
        expression.push(UNKNOWN)

        map.setPaintProperty(
          'h3-fill',
          'fill-color',
          expression as ExpressionSpecification
        )
      }

      if (next === 'cropCategory' || next === 'cropType') {
        const cropScores = calculateCropPotential(
          data.map(cell => ({
            h3Index: cell.h3Index,
            totalAreaHa: cell.totalAreaHa ?? null,
            cropAreaHa: !cell.hasCropData
              ? null
              : next === 'cropCategory'
                ? cell.cropCategories
                  ? cell.cropCategories[crop]?.area_ha ?? 0
                  : null
                : cropAreas.get(cell.h3Index) ?? 0
          }))
        )

        setCropAnalysis(map, {
          name: next === 'cropCategory'
            ? categoryMap[crop] ?? crop
            : crop,
          scores: cropScores
        })
      } else {
        setCropAnalysis(map, null)
      }

      if (isProductMetric) {
        setProductAnalysis(map, {
          series,
          cells: productCells
        })
        setSelectedSeries(series)
      } else {
        setProductAnalysis(map, null)
      }

      setActiveCropCategory(
        map,
        next === 'cropCategory' || (isProductMetric && crop) ? crop : null
      )

      setBusinessAnalysis(map, {
        metric: next,
        metricLabel: METRICS[next].label,
        crop,
        cropName: next === 'cropCategory' || isProductMetric
          ? categoryMap[crop] ?? crop
          : crop,
        series: isProductMetric ? series : '',
        values: regionalValues,
        limits: METRICS[next].limits,
        unit: METRICS[next].unit,

      })

      map.fire('cropanalysischange')

      setSelectedCrop(crop)
      setSelectedValueCount(validCount)
      setMetric(next)

      const isCropMetric = next === 'cropCategory' || next === 'cropType'
      onChangeRef.current?.({
        metric: next,
        crop: isCropMetric || isProductMetric ? crop || null : null,
        series: isProductMetric ? series : null
      })

    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Ladefehler'
      )
    } finally {
      setLoading(false)
    }
  }

  const changeMetricRef = useRef(changeMetric)
  useEffect(() => {
    changeMetricRef.current = changeMetric
  })

  // Gespeicherte Auswahl einmal wiederherstellen, sobald das H3-Raster da ist (die Karte lädt asynchron)
  useEffect(() => {
    mounted.current = true
    const initial = initialRef.current
    if (!initial || !isMetric(initial.metric)) {
      return () => { mounted.current = false }
    }
    const metricToRestore = initial.metric
    const timer = window.setInterval(() => {
      if (!mapRef.current?.getLayer('h3-fill')) return
      window.clearInterval(timer)
      void changeMetricRef.current(metricToRestore, initial.crop ?? '', initial.series ?? '')
    }, 250)
    return () => {
      mounted.current = false
      window.clearInterval(timer)
    }
    // nur beim Einhängen (mapRef ist stabil): spätere Änderungen kommen über die Auswahl selbst
  }, [mapRef])

  const cfg = METRICS[metric]

  const isProduct =
    metric === 'productPotential' ||
    metric === 'productFarmCount'

  const selectedProduct = products.find(
    p => p.series === selectedSeries
  )

  const isCrop =
    metric === 'cropCategory' || metric === 'cropType'

  const content = (
    <>

      <label style={{
        display: 'block',
        marginTop: 12,
        fontWeight: 600
      }}>
        Themenbereich

        <select
          value={group}
          disabled={loading}
          style={selectStyle}
          onChange={e =>
            void changeMetric(GROUPS[e.target.value][0])
          }
        >
          {Object.keys(GROUPS).map(key => (
            <option key={key} value={key}>{key}</option>
          ))}
        </select>
      </label>

      <label style={{ fontWeight: 600 }}>
        Kennzahl

        <select
          value={metric}
          disabled={loading}
          style={selectStyle}
          onChange={e =>
            void changeMetric(
              e.target.value as Metric,
              isProduct ? selectedCrop : '',
              isProduct ? selectedSeries : ''
            )
          }
        >
          {GROUPS[group].map(key => (
            <option key={key} value={key}>
              {METRICS[key].label}
            </option>
          ))}
        </select>
      </label>

      {metric === 'cropCategory' && (
        <label style={{ fontWeight: 600 }}>
          Kulturkategorie

          <select
            value={selectedCrop}
            disabled={loading}
            style={selectStyle}
            onChange={e =>
              void changeMetric(metric, e.target.value)
            }
          >
            {Object.entries(categories)
              .sort((a, b) => a[1].localeCompare(b[1], 'de'))
              .map(([key, name]) => (
                <option key={key} value={key}>{name}</option>
              ))}
          </select>
        </label>
      )}

      {metric === 'cropType' && (
        <label style={{ fontWeight: 600 }}>
          Kulturart ({cropTypes.length})

          <select
            value={selectedCrop}
            disabled={loading}
            style={selectStyle}
            onChange={e =>
              void changeMetric(metric, e.target.value)
            }
          >
            {cropTypes.map(crop => (
              <option key={crop} value={crop}>
                {crop}
              </option>
            ))}
          </select>
        </label>
      )}

      {isProduct && (
        <label style={{ fontWeight: 600 }}>
          John-Deere-Baureihe

          <select
            value={selectedSeries}
            disabled={loading}
            style={selectStyle}
            onChange={e =>
              void changeMetric(metric, selectedCrop, e.target.value)
            }
          >
            {products.map(product => (
              <option
                key={product.series}
                value={product.series}
              >
                John Deere {product.series}
              </option>
            ))}
          </select>
        </label>
      )}

      {isProduct && (
        <label style={{ fontWeight: 600 }}>
          Kulturfilter (optional){' '}

          <select
            value={selectedCrop}
            disabled={loading}
            style={selectStyle}
            onChange={e =>
              void changeMetric(metric, e.target.value, selectedSeries)
            }
          >
            <option value="">Alle Kulturen</option>
            {Object.entries(categories)
              .sort((a, b) => a[1].localeCompare(b[1], 'de'))
              .map(([key, name]) => (
                <option key={key} value={key}>{name}</option>
              ))}
          </select>
        </label>
      )}

      {isProduct && selectedProduct && (
        <div style={{
          padding: 10,
          marginTop: 6,
          border: '1px solid var(--km-ok-border, #bbf7d0)',
          borderRadius: 7,
          background: 'var(--km-ok-bg, #f0fdf4)',
          color: 'var(--km-ok-ink, #166534)'
        }}>
          <strong>
            John Deere {selectedProduct.series}
          </strong>

          <p style={{ margin: '6px 0', fontSize: 12 }}>
            {selectedProduct.syntheticFarmCount
              .toLocaleString('de-DE')}
            {' '}synthetisch zugeordnete Betriebe
            österreichweit
          </p>

          <p style={{ margin: '4px 0', fontSize: 11 }}>
            {selectedProduct.regionalCellCount
              .toLocaleString('de-DE')}
            {' '}H3-Zellen mit Zuordnungen österreichweit
          </p>
        </div>
      )}

      {loading && (
        <p>Regionaldaten werden geladen ...</p>
      )}

      {error && (
        <p style={{ color: 'var(--km-error, #b91c1c)' }}>{error}</p>
      )}

      <div style={{
        marginTop: 8,
        padding: 10,
        borderRadius: 7,
        background: 'var(--km-inset, #f8fafc)',
        border: '1px solid var(--km-line, #e2e8f0)'
      }}>

        <strong>{cfg.label}</strong>

        {isProduct && selectedCrop && (
          <p style={{ fontSize: 11 }}>
            Kulturfilter: {categories[selectedCrop] ?? selectedCrop}.
            Nur Regionen mit erfasster Anbaufläche.
            Der Produkt-Score bleibt unverändert und ist nicht kulturspezifisch.
            Nicht passende Zellen bleiben transparent.
          </p>
        )}

        {COLORS.map((color, i) => (
          <div key={color} style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            marginTop: 6
          }}>
            <span style={{
              background: color,
              width: 16,
              height: 16,
              borderRadius: 3,
              flexShrink: 0,
              boxShadow: 'var(--km-chip-ring, none)'
            }} />

            {i === 0
              ? `${isCrop || isProduct ? 'Über 0 bis unter' : 'Unter'} ${cfg.limits[0]} ${cfg.unit}`
              : i === 4
                ? `Ab ${cfg.limits[3]} ${cfg.unit}`
                : `${cfg.limits[i - 1]} bis unter ${cfg.limits[i]} ${cfg.unit}`}
          </div>
        ))}

        {isCrop && (
          <p style={{ fontSize: 11 }}>
            Hellgrau: Kein erfasster Anbau
          </p>
        )}

        {isProduct && (
          <p style={{ fontSize: 11 }}>
            Hellgrau: Keine synthetische Zuordnung
            zur ausgewählten Baureihe
          </p>
        )}

        <p style={{ fontSize: 11 }}>
          Grau: Keine Daten
        </p>

        {selectedValueCount !== null && (
          <p style={{ fontSize: 11 }}>
            {selectedValueCount.toLocaleString('de-DE')}
            {' '}H3-Zellen mit {
              isProduct ? 'Produktzuordnungen'
                : isCrop ? 'Anbau' : 'Werten'
            }
          </p>
        )}

        <p style={{
          color: 'var(--km-muted, #64748b)',
          fontSize: 10,
          marginBottom: 0
        }}>
          Datenquelle: {cfg.source}
        </p>
      </div>

      {isProduct && (
        <div style={{
          marginTop: 8,
          fontSize: 11,
          lineHeight: 1.5,
          color: 'var(--km-muted, #64748b)'
        }}>
          Modellierte Produktaffinitäten, keine realen
          Kunden oder Kaufabsichten. Der Produktindex
          ist nur innerhalb derselben Baureihe
          vergleichbar. Bei wenigen Zuordnungen ist
          die absolute Betriebsanzahl besonders wichtig.

          <p>
            White Spots und Top-10-Empfehlungen
            beziehen sich hier weiterhin auf das
            allgemeine Marktpotenzial.
          </p>
        </div>
      )}
      <BusinessHypothesisPanel
        metric={metric}
        crop={selectedCrop}
        cropName={
          metric === 'cropCategory'
            ? categories[selectedCrop] ?? selectedCrop
            : selectedCrop
        }
        series={selectedSeries}
      />
    </>
  )

  if (embedded) return <div>{content}</div>

  return (
    <details open style={{
      marginTop: 16,
      paddingTop: 12,
      borderTop: '1px solid #ddd'
    }}>

      <summary style={{
        cursor: 'pointer',
        fontWeight: 'bold',
        fontSize: 13
      }}>
        Regionale Marktanalyse
      </summary>
      {content}
    </details>
  )
}
