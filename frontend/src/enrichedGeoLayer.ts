import keycloak from './keycloak'

const GEO_SERVICE_URL: string =
  import.meta.env.VITE_GEO_SERVICE_URL ||
  'http://localhost:8083'

export type EnrichedGeoCell = {
  h3Index: string
  totalAreaHa: number | null
  state: string | null
  elevationM: number | null
  slopeDeg: number | null
  estimatedFarmCount: number | null
  syntheticFarmCount: number | null
  syntheticTractorCount: number | null
  precisionFarmingRate: number | null
  cropCategories: Record<string, CropCategory> | null
  mountainFarmCount: number | null
  cattleFarmCount: number | null
  cattleLivestockUnits: number | null
  agriculturalFarmCount: number | null
  irrigableAreaHa: number | null
  areaPerFarmHa: number | null
  tractorsPerFarm: number | null
  tractorsUpTo40Kw: number | null
  tractors41To60Kw: number | null
  tractors61To100Kw: number | null
  tractors101PlusKw: number | null
  gpsFarms: number | null
  roboticsFarms: number | null
  variableRateFarms: number | null
  sharedMachineFarms: number | null
  externalTractorFarms: number | null
  temperatureC: number | null
  precipitationMm: number | null
  sunshineHours: number | null
  vegetationTemperatureC: number | null
  vegetationPrecipitationMm: number | null
  vegetationSunshineHours: number | null
  hasCropData: boolean
  hasTerrainData: boolean
  hasClimateData: boolean
  hasFarmData: boolean
  hasSyntheticData: boolean
}

export type CropCategory = {
  name: string
  area_ha: number
  area_share: number
}

export type RegionalProfile = {
  total_recorded_area_ha: number | null
  crop_categories: Record<string, CropCategory> | null
  elevation_m: number | null
  slope_deg: number | null
  climate: Record<string, unknown> | null
  farm_estimates: Record<string, unknown> | null
  dominant_agricultural_state: string | null
  state_shares: Record<string, number> | null
  has_crop_data: boolean
  has_terrain_data: boolean
  has_complete_climate_data: boolean
  has_farm_data: boolean
  irrigable_area_exceeds_recorded_area: boolean | null
}

export type MachineProfile = {
  synthetic_farm_count: number
  synthetic_farm_area_ha: number
  synthetic_tractor_count: number
  synthetic_tractor_owner_farms: number
  tractors_up_to_40_kw: number
  tractors_41_60_kw: number
  tractors_61_100_kw: number
  tractors_101_plus_kw: number
  shared_machine_farms: number
  external_tractor_farms: number
  precision_farms: number
  gps_farms: number
  robotics_farms: number
  variable_rate_farms: number
  tractors_per_farm: number
  precision_farming_rate: number
  modeled_to_recorded_area_ratio: number | null
  data_type: 'synthetic'
}

export type EnrichedGeoDetails = {
  h3Index: string
  regionalProfile: RegionalProfile
  machineProfile: MachineProfile | null
  syntheticData: boolean
  sources: Record<string, string>
}

async function geoGet<T>(path: string): Promise<T> {
  await keycloak.updateToken(30)

  const response = await fetch(
    `${GEO_SERVICE_URL}/api/geo/h3${path}`,
    {
      headers: {
        Authorization: `Bearer ${keycloak.token}`
      }
    }
  )

  if (!response.ok) {
    throw new Error(
      `Geo-Service antwortet mit HTTP ${response.status}`
    )
  }

  return await response.json() as T
}

export async function fetchEnrichedGeoCells():
  Promise<EnrichedGeoCell[]> {

  return geoGet<EnrichedGeoCell[]>('/enriched')
}

export async function fetchEnrichedGeoDetails(
  h3Index: string
): Promise<EnrichedGeoDetails> {

  return geoGet<EnrichedGeoDetails>(
    `/${encodeURIComponent(h3Index)}/details`
  )
}


export type CropArea = {
  h3Index: string
  areaHa: number
}

export async function fetchCropTypes(): Promise<string[]> {
  return geoGet<string[]>('/crops')
}

export async function fetchCropAreas(
  crop: string
): Promise<CropArea[]> {
  return geoGet<CropArea[]>(
    '/crop-areas?crop=' + encodeURIComponent(crop)
  )
}
