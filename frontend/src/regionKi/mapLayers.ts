// Was die übrigen Ebenen der Karte zu einer Zelle zeigen (#186): Vertriebsgebiet, Fahrzeitzone, Marktlücke,
// Top-10-Empfehlung und gewählte Kultur. Gleiche Regeln wie die Ebenen selbst (whiteSpotLayers, cellColourLayer),
// damit die KI dasselbe sieht wie die Karte.
import { cellToLatLng, isValidCell } from 'h3-js'
import type { Feature, FeatureCollection, Polygon } from 'geojson'
import { contextualPotential } from '../contextualPotential'
import type { CropAnalysis } from '../cropAnalysisState'
import type { ProductAnalysis } from '../productAnalysisState'
import type { BusinessAnalysis } from '../businessAnalysisState'
import { pointInRing, type PotentialResult } from '../potentialLayer'
import { WHITE_SPOT_MIN_POINTS } from '../whiteSpotLayers'
import type { RegionFacts } from './regionFacts'

export type MapLayerFacts = NonNullable<RegionFacts['layers']>

type Territory = { outletCity: string | null; ring: number[][] }

let territories: Promise<Territory[]> | null = null

/** Vertriebsgebiete mit dem Ort ihres Standorts; der Verkäufer bleibt bewusst draußen (geht an das LLM). */
function loadTerritories(): Promise<Territory[]> {
  territories ??= fetch('/territories.geojson')
    .then(r => {
      if (!r.ok) throw new Error('Vertriebsgebiete konnten nicht geladen werden')
      return r.json() as Promise<FeatureCollection<Polygon>>
    })
    .then(data =>
      data.features.map((f: Feature<Polygon>) => ({
        outletCity: typeof f.properties?.outletCity === 'string' ? f.properties.outletCity : null,
        ring: f.geometry.coordinates[0]
      }))
    )
    .catch(error => {
      territories = null
      throw error
    })
  return territories
}

/** Ort des Standorts, in dessen Vertriebsgebiet die Zellmitte liegt; null, wenn keines. */
export async function territoryOutletOf(h3Index: string): Promise<string | null> {
  if (!isValidCell(h3Index)) return null
  const [lat, lng] = cellToLatLng(h3Index)
  const hit = (await loadTerritories()).find(t => pointInRing(lat, lng, t.ring))
  return hit?.outletCity ?? null
}

/**
 * @param exactTravelTime true, wenn die Fahrzeitzonen berechnet wurden; sonst nähert die Karte sie über 60 km Luftlinie
 */
export function mapLayerFacts(
  base: PotentialResult,
  analysis: CropAnalysis | null,
  h3Index: string,
  exactTravelTime: boolean,
  territoryOutlet: string | null,
  product: ProductAnalysis | null = null,
  topic: BusinessAnalysis | null = null
): MapLayerFacts {
  const active = contextualPotential(base, analysis)
  const coverage = base.coverageByCell.get(h3Index)
  const score = active.scoresByCell.get(h3Index)
  const top = active.highlights.findIndex(h => h.h3Index === h3Index)
  const rank = active.rankByCell.get(h3Index)
  const crop = analysis?.scores.get(h3Index)

  return {
    inTerritory: base.territoryCells.has(h3Index),
    territoryOutlet,
    within60Min: coverage ? coverage.isochrone === 1 : null,
    travelTimeApproximated: !exactTravelTime,
    // wie whiteSpotLayers: Score ab Mindestpunktzahl, kein eigener Kunde, höchstens einfach abgedeckt
    marketGap: score
      ? !active.customerCells.has(h3Index) &&
        score.potentialPoints >= WHITE_SPOT_MIN_POINTS &&
        coverage !== undefined &&
        coverage.total <= 1
      : null,
    recommendationRank: top >= 0 ? top + 1 : null,
    potentialRank: rank ?? null,
    rankedCells: rank ? active.rankByCell.size : null,
    cropFocus: analysis
      ? {
          crop: analysis.name,
          points: crop ? crop.points : null,
          share: crop ? Math.min(Math.max(crop.share, 0), 1) : null,
          areaHa: crop ? crop.areaHa : null
        }
      : null,
    selectedSeries: product?.series || topic?.series || null,
    analysisMetric: topic?.metric || null,
    analysisTopic: topic ? themenbereich(topic) : null
  }
}

/** z. B. „Produktpotenzial: John Deere 5ML“ oder „Kulturkategorie: Obst“ */
export function themenbereich(topic: BusinessAnalysis): string {
  const zusatz = topic.series ? `John Deere ${topic.series}` : topic.cropName
  return zusatz ? `${topic.metricLabel}: ${zusatz}` : topic.metricLabel
}
