import { contextualPotential } from './contextualPotential'
import { getCropAnalysis } from './cropAnalysisState'
import { getProductAnalysis } from './productAnalysisState'
import { getBusinessAnalysis } from './businessAnalysisState'
import type { GeoJSONSource } from 'mapbox-gl'
import { appendCropPotential } from './cropPotentialPopup'
import { addRegionalDetailsButton } from './regionalPopup'
import mapboxgl from 'mapbox-gl'
import type { Map as MapboxMap } from 'mapbox-gl'
import type { Feature, Polygon } from 'geojson'
import { cellToLatLng } from 'h3-js'
import { computePotential } from './potentialLayer'
import { classifyCell, CELL_COLOURS, type CellColour } from './cellColors'
import { haversineKm, type Highlight } from './potentialScore'
import { isCellStatusPopupActive } from './cellPopupMode'
import { mapLayerFacts, territoryOutletOf } from './regionKi/mapLayers'

const STATUS_TEXT: Record<CellColour, string> = {
  yellow: 'Empfehlung',
  green: 'Kunde vorhanden',
  white: 'Agrarfläche ohne Kunde',
  red: 'Keine bekannten Agrarflächen'
}

export async function addCellColourLayer(
  map: MapboxMap,
  grid: Feature<Polygon>[],
  isochroneCells: Set<string> | null,
  onRecommendationsChange?: (items: Highlight[]) => void
): Promise<Highlight[]> {
  try {
    const base = await computePotential(isochroneCells)
    const { farmland, scoresByCell, customerCells, territoryCells, coverageByCell, rankByCell, highlights, outlets } = base
    const recommended = new Set(highlights.map((h) => h.h3Index))

    const features: Feature<Polygon, Record<string, unknown>>[] = []
    for (const feature of grid) {
      const h3Index = String(feature.properties?.h3Index ?? '')
      if (!h3Index) continue

      const hectares = farmland.get(h3Index)
      const hasFarmland = hectares !== undefined
      const hasCustomer = customerCells.has(h3Index)
      const colour = classifyCell({
        isRecommendation: recommended.has(h3Index),
        hasCustomer,
        hasFarmland
      })
      if (colour === 'white' && !hasFarmland) continue

      const [lat, lng] = cellToLatLng(h3Index)
      let distanceKm: number | null = null
      for (const o of outlets) {
        const d = haversineKm(lat, lng, o.lat, o.lng)
        if (distanceKm === null || d < distanceKm) distanceKm = d
      }
      const score = scoresByCell.get(h3Index)
      const coverage = coverageByCell.get(h3Index)
      const rank = rankByCell.get(h3Index)

      features.push({
        type: 'Feature' as const,
        properties: {
          colour: CELL_COLOURS[colour],
          opacity: colour === 'yellow' ? 0.55 : 0,
          status: STATUS_TEXT[colour],
          h3Index,
          hectares: hasFarmland ? Math.round(hectares) : -1,
          weighted: score ? Math.round(score.weightedPotential * 10) / 10 : -1,
           regionalPoints: score?.potentialPoints ?? -1,
          distanceKm: distanceKm === null ? -1 : Math.round(distanceKm),
          customer: hasCustomer ? 1 : 0,
          territory: territoryCells.has(h3Index) ? 1 : 0,
          coverage: coverage ? coverage.total : 0,
          isochrone: coverage ? coverage.isochrone : 0,
          rank: rank ?? -1
        },
        geometry: feature.geometry
      })
    }

    map.addSource('cell-colours', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features }
    })
    map.addLayer({
      id: 'cell-colours-fill',
      type: 'fill',
      source: 'cell-colours',
      paint: { 'fill-color': ['get', 'colour'], 'fill-opacity': 0 }
    })


    map.on('click', 'cell-colours-fill', (event) => {
      const props = event.features?.[0]?.properties
      // Marktlücken ausgeblendet: Den Klick beantwortet das Hektar-Popup (siehe cellPopupMode.ts)
      if (!props || !isCellStatusPopupActive(map)) return

      const box = document.createElement('div')
      box.style.cssText =
        'color:#172033;padding:10px;text-align:left;' +
        'font-family:inherit;width:270px;max-width:100%;' +
        'box-sizing:border-box;line-height:1.4'

      function numeric(value: unknown): number | null {
        if (value === null || value === undefined || value === '') return null
        const n = Number(value)
        return Number.isFinite(n) && n >= 0 ? n : null
      }

      function fmt(value: number | null, digits = 1): string {
        return value === null ? '–' :
          value.toLocaleString('de-DE', {
            maximumFractionDigits: digits
          })
      }

      const score = numeric(props.regionalPoints)
      const weighted = numeric(props.weighted)
      const hectares = numeric(props.hectares)
      const distance = numeric(props.distanceKm)
      const coverage = numeric(props.coverage)
      const rank = numeric(props.rank)

      const title = document.createElement('h3')
      title.textContent = 'Regionales Marktpotenzial'
      title.style.cssText =
        'font-size:15px;font-weight:700;margin:0 0 16px'

      box.append(title)

      const hero = document.createElement('div')
      hero.style.cssText =
        'display:flex;align-items:center;gap:14px;margin-bottom:16px'

      const color =
        score === null ? '#9ca3af' :
        score >= 80 ? '#7028a0' :
        score >= 60 ? '#b83280' :
        score >= 40 ? '#e76f51' :
        score >= 20 ? '#f6ad55' :
        '#d4ad50'

      const category =
        score === null ? 'Nicht bewertet' :
        score >= 80 ? 'Sehr hohes Potenzial' :
        score >= 60 ? 'Hohes Potenzial' :
        score >= 40 ? 'Mittleres Potenzial' :
        score >= 20 ? 'Geringes Potenzial' :
        'Sehr geringes Potenzial'

      const ring = document.createElement('div')
      ring.style.cssText =
        'width:100px;height:100px;border-radius:50%;' +
        'flex-shrink:0;display:grid;place-items:center;' +
        'background:conic-gradient(' + color + ' ' +
        Math.min(100, score ?? 0) +
        '%,#e5e7eb 0)'

      const inner = document.createElement('div')
      inner.style.cssText =
        'width:82px;height:82px;border-radius:50%;' +
        'background:white;display:flex;flex-direction:column;' +
        'align-items:center;justify-content:center'

      const scoreText = document.createElement('strong')
      scoreText.textContent = fmt(score)
      scoreText.style.cssText =
        'font-size:26px;line-height:1.1;color:' + color

      const scale = document.createElement('small')
      scale.textContent = 'von 100'
      scale.style.color = '#64748b'

      inner.append(scoreText, scale)
      ring.append(inner)

      const status = document.createElement('div')
      status.style.flex = '1'

      const categoryTitle = document.createElement('strong')
      categoryTitle.textContent = category
      categoryTitle.style.cssText =
        'font-size:15px;display:block;margin-bottom:5px'

      const rankText = document.createElement('div')
      rankText.textContent = rank !== null && rank > 0
        ? 'Rang ' + fmt(rank, 0)
        : 'Ohne Rang'

      rankText.style.cssText =
        'font-size:12px;color:#64748b'

      const customer = document.createElement('div')
      customer.textContent = Number(props.customer) === 1
        ? 'Bekannter Kunde vorhanden'
        : 'Kein bekannter Kunde'

      customer.style.cssText =
        'font-size:12px;margin-top:8px;color:#475569'

      status.append(categoryTitle, rankText, customer)
      hero.append(ring, status)
      box.append(hero)

      const grid = document.createElement('div')
      grid.style.cssText =
        'display:grid;grid-template-columns:1fr 1fr;' +
        'gap:9px;border-top:1px solid #e5e7eb;' +
        'padding-top:12px'

      function metric(label: string, value: string) {
        const card = document.createElement('div')
        card.style.cssText =
          'background:#f8fafc;border:1px solid #e2e8f0;' +
          'border-radius:8px;padding:10px'

        const caption = document.createElement('div')
        caption.textContent = label
        caption.style.cssText =
          'font-size:11px;color:#64748b;margin-bottom:4px'

        const amount = document.createElement('strong')
        amount.textContent = value
        amount.style.cssText =
          'font-size:17px;font-weight:700;color:#172033'

        card.append(caption, amount)
        grid.append(card)
      }

      metric('Agrarfläche',
        hectares === null ? '–' : fmt(hectares, 0) + ' ha')

      metric('Nächster JD-Händler',
        distance === null ? '–' : fmt(distance, 0) + ' km')

      metric('Marktabdeckung',
        coverage === null ? '–' : fmt(coverage, 0) + ' von 3')

      metric('Vertriebspotenzial', fmt(weighted))

      box.append(grid)

      const confidence = document.createElement('p')
      confidence.textContent = score === null
        ? 'Konfidenz: unbekannt'
        : 'Konfidenz: niedrig · Modell- und Testdaten'

      confidence.style.cssText =
        'font-size:11px;color:#64748b;margin:12px 0 2px'

      box.append(confidence)

      // #186: Kartenebenen für die KI-Einschätzung, erst wenn Popup oder Profil sie brauchen
      const cell = String(props.h3Index)
      let ebenen: Promise<ReturnType<typeof mapLayerFacts>> | null = null
      const karte = () => {
        ebenen ??= territoryOutletOf(cell)
          .catch(() => null)
          .then(outlet => mapLayerFacts(
            base, getCropAnalysis(map), cell, isochroneCells !== null, outlet, getProductAnalysis(map),
            getBusinessAnalysis(map)
          ))
        return ebenen
      }

      appendCropPotential(
        box,
        map,
        cell,
        {
          score,
          coverage: score === null ? null : coverage,
          customer: Number(props.customer) === 1,
          distanceKm: distance,
          karte
        }
      )
       addRegionalDetailsButton(box, cell, {
        abdeckung: coverage,
        entfernungKm: distance,
        kunde: Number(props.customer) === 1,
        karte
      })

      setTimeout(() => {
        new mapboxgl.Popup({ closeButton: true, maxWidth: '330px' })
          .setLngLat(event.lngLat)
          .setDOMContent(box)
          .addTo(map)
      }, 0)
    })
    function refreshRecommendations() {
      const active = contextualPotential(
        base, getCropAnalysis(map)
      )

      const selected = new Set(
        active.highlights.map(h => h.h3Index)
      )

      const updated = features.map(feature => ({
        ...feature,
        properties: {
          ...feature.properties,
          opacity: selected.has(
            String(feature.properties.h3Index)
          ) ? 0.55 : 0
        }
      }))

      map.getSource<GeoJSONSource>(
        'cell-colours'
      )?.setData({
        type: 'FeatureCollection',
        features: updated
      })

      onRecommendationsChange?.(active.highlights)

      return active.highlights
    }

    map.on(
      'cropanalysischange',
      refreshRecommendations
    )

    return refreshRecommendations()
  } catch (error) {
    console.error('Fehler bei den Zellfarben:', error)
    return []
  }
}