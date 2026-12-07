import keycloak from './keycloak'

const GEO_SERVICE_URL: string =
  import.meta.env.VITE_GEO_SERVICE_URL ||
  'http://localhost:8083'

export type JohnDeereProduct = {
  series: string
  manufacturer: string
  segment: string
  application: string
  sourceType: string
  syntheticFarmCount: number
  regionalCellCount: number
}

export type ProductPotentialCell = {
  h3Index: string
  series: string
  hasModelData: boolean
  syntheticFarmCount: number | null
  totalSyntheticFarms: number | null
  meanAffinityScore: number | null
  regionalFarmShare: number | null
  productPotentialScore: number | null
  dataType: 'synthetic'
}

export type RegionalProduct = {
  series: string
  segment: string
  application: string
  syntheticFarmCount: number
  totalSyntheticFarms?: number
  totalCropFarms?: number
  regionalFarmShare?: number
  cropFarmShare?: number
  recordedCropAreaHa?: number
  meanAffinityScore: number
  productPotentialScore?: number
}

export type RegionalProductProfile = {
  h3Index: string
  cropCategory: string | null
  dataType: 'synthetic'
  hasModelData: boolean
  hasCropModelData?: boolean
  products: RegionalProduct[]
}

async function productGet<T>(
  path: string
): Promise<T> {
  await keycloak.updateToken(30)

  const response = await fetch(
    `${GEO_SERVICE_URL}/api/geo${path}`,
    {
      headers: {
        Authorization: `Bearer ${keycloak.token}`
      }
    }
  )

  if (!response.ok) {
    throw new Error(
      `Produkt-API antwortet mit HTTP ${response.status}`
    )
  }

  return await response.json() as T
}

export function fetchJohnDeereProducts():
  Promise<JohnDeereProduct[]> {

  return productGet('/products')
}

export function fetchProductPotential(
  series: string
): Promise<ProductPotentialCell[]> {

  return productGet(
    '/products/potential?series=' +
    encodeURIComponent(series)
  )
}

export function fetchRegionalProducts(
  h3Index: string,
  cropCategory?: string
): Promise<RegionalProductProfile> {

  const query = cropCategory
    ? '?crop=' + encodeURIComponent(cropCategory)
    : ''

  return productGet(
    `/h3/${encodeURIComponent(h3Index)}/products${query}`
  )
}
