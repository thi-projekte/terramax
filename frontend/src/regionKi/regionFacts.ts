// Strukturierte Daten einer Region (H3-Zelle) für die KI-Einschätzung (#186). Spiegel von RegionFacts im
// terramax-service. Bewusst getrennt von der Anzeige, damit auch andere Stellen (z. B. der MCP-Server aus #189)
// dieselbe Zusammenstellung nutzen können.
import { cellToLatLng, isValidCell } from 'h3-js'
import type { EnrichedGeoDetails } from '../enrichedGeoLayer'
import type { RegionalProductProfile } from '../productGeoLayer'

export type RegionFacts = {
  h3Index: string
  latitude: number | null
  longitude: number | null
  state: string | null
  market: {
    potentialScore: number | null
    coverage: number | null
    nearestDealerKm: number | null
    knownCustomer: boolean | null
  }
  agriculture: {
    areaHa: number | null
    farms: number | null
    mountainFarms: number | null
    cattleFarms: number | null
    cattleLivestockUnits: number | null
    irrigableAreaHa: number | null
    crops: { name: string; areaHa: number; share: number }[]
  }
  site: {
    elevationM: number | null
    slopeDeg: number | null
    temperatureC: number | null
    precipitationMm: number | null
    sunshineHours: number | null
  }
  machines: {
    modeledFarms: number | null
    tractors: number | null
    tractorsPerFarm: number | null
    tractorsUpTo40Kw: number | null
    tractors41To60Kw: number | null
    tractors61To100Kw: number | null
    tractors101PlusKw: number | null
    precisionFarmingRate: number | null
    gpsFarms: number | null
  } | null
  /** John-Deere-Baureihen mit synthetischer Affinität in der Zelle; nur daraus wählt die KI Produkte */
  products: {
    series: string
    segment: string | null
    application: string | null
    modeledFarms: number | null
    affinity: number | null
    /** Produktpotenzial 0–100, danach färbt die Produktebene der Karte */
    potentialScore: number | null
  }[]
  /** Übrige Ebenen der Karte (Vertriebsgebiet, Fahrzeitzone, Marktlücke, Empfehlung, gewählte Kultur) */
  layers: {
    inTerritory: boolean | null
    /** Ort des Standorts des Gebiets, nie der Verkäufer */
    territoryOutlet: string | null
    within60Min: boolean | null
    travelTimeApproximated: boolean | null
    marketGap: boolean | null
    recommendationRank: number | null
    potentialRank: number | null
    rankedCells: number | null
    cropFocus: { crop: string; points: number | null; share: number | null; areaHa: number | null } | null
    /** Baureihe, die in der Produktebene der Karte gewählt ist; kommt bei den Produkten immer zuerst */
    selectedSeries: string | null
    /** Kennung des Themenbereichs der Analyse in der Karte, z. B. marketPotential */
    analysisMetric: string | null
    /** Themenbereich, wie er in der Karte heißt; danach richtet sich der Schwerpunkt der KI */
    analysisTopic: string | null
  } | null
}

/** Was die Karte zur Zelle schon weiß (Popup) plus das nachgeladene Marktpotenzial. */
export type MarktKontext = {
  potentialScore?: number | null
  coverage?: number | null
  nearestDealerKm?: number | null
  knownCustomer?: boolean | null
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function zellmitte(h3Index: string): [number | null, number | null] {
  if (!isValidCell(h3Index)) return [null, null]
  try {
    const [lat, lng] = cellToLatLng(h3Index)
    return [lat, lng]
  } catch {
    return [null, null]
  }
}

export function buildRegionFacts(
  data: EnrichedGeoDetails,
  h3Index: string,
  markt: MarktKontext,
  produkte?: RegionalProductProfile | null,
  ebenen?: RegionFacts['layers']
): RegionFacts {
  const r = data.regionalProfile
  const c = r.climate ?? {}
  const f = r.farm_estimates ?? {}
  const m = data.machineProfile
  const [latitude, longitude] = zellmitte(h3Index)

  return {
    h3Index,
    latitude,
    longitude,
    state: r.dominant_agricultural_state ?? null,
    market: {
      potentialScore: num(markt.potentialScore),
      coverage: num(markt.coverage),
      nearestDealerKm: num(markt.nearestDealerKm),
      knownCustomer: typeof markt.knownCustomer === 'boolean' ? markt.knownCustomer : null
    },
    agriculture: {
      areaHa: num(r.total_recorded_area_ha),
      farms: num(f.estimated_farm_count),
      mountainFarms: num(f.estimated_mountain_farm_count),
      cattleFarms: num(f.estimated_cattle_farm_count),
      cattleLivestockUnits: num(f.estimated_cattle_livestock_units),
      irrigableAreaHa: num(f.estimated_irrigable_area_ha),
      crops: Object.values(r.crop_categories ?? {})
        .filter(k => num(k.area_ha) !== null && num(k.area_share) !== null)
        .sort((a, b) => b.area_ha - a.area_ha)
        .map(k => ({ name: k.name, areaHa: k.area_ha, share: Math.min(Math.max(k.area_share, 0), 1) }))
    },
    site: {
      elevationM: num(r.elevation_m),
      slopeDeg: num(r.slope_deg),
      temperatureC: num(c.mean_annual_temperature_c),
      precipitationMm: num(c.mean_annual_precipitation_mm),
      sunshineHours: num(c.mean_annual_sunshine_hours)
    },
    machines: m
      ? {
          modeledFarms: num(m.synthetic_farm_count),
          tractors: num(m.synthetic_tractor_count),
          tractorsPerFarm: num(m.tractors_per_farm),
          tractorsUpTo40Kw: num(m.tractors_up_to_40_kw),
          tractors41To60Kw: num(m.tractors_41_60_kw),
          tractors61To100Kw: num(m.tractors_61_100_kw),
          tractors101PlusKw: num(m.tractors_101_plus_kw),
          precisionFarmingRate: num(m.precision_farming_rate),
          gpsFarms: num(m.gps_farms)
        }
      : null,
    products: produkte?.hasModelData
      ? produkte.products
          .filter(p => p.series)
          .map(p => ({
            series: p.series,
            segment: p.segment ?? null,
            application: p.application ?? null,
            modeledFarms: num(p.syntheticFarmCount),
            affinity: num(p.meanAffinityScore),
            potentialScore: num(p.productPotentialScore)
          }))
      : [],
    layers: ebenen ?? null
  }
}
