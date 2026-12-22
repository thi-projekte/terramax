import { useEffect, useRef } from 'react'
import { addRegionalDetailsButton } from '../regionalPopup'
import { asRecord, finiteNumber, profileRegion, type MarketRegion } from './assistantMarketMap'

type Props = {
  data: Record<string, unknown>
  onShow: (region: MarketRegion) => void
}

function format(value: unknown, unit = '', digits = 0): string {
  const number = finiteNumber(value)
  return number === null ? '–' : number.toLocaleString('de-DE', {
    maximumFractionDigits: digits,
  }) + unit
}

function ProfileDashboard({ h3Index, crop }: Readonly<{ h3Index: string; crop: string }>) {
  const container = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const element = container.current
    if (!element) return
    element.dataset.activeCropCategory = crop
    return addRegionalDetailsButton(element, h3Index)
  }, [h3Index, crop])
  return <div ref={container} />
}

export default function AssistantMarketProfile({ data, onShow }: Readonly<Props>) {
  const region = profileRegion(data)
  if (!region) return null
  const details = asRecord(data.regionalDetails)
  const regional = asRecord(details.regionalProfile)
  const farms = asRecord(regional.farm_estimates)
  const machines = asRecord(details.machineProfile)
  const precision = finiteNumber(machines.precision_farming_rate)
  const crops = Object.values(asRecord(regional.crop_categories)).map(asRecord)
    .filter(crop => typeof crop.name === 'string' && finiteNumber(crop.area_ha) !== null)
    .sort((a, b) => (finiteNumber(b.area_ha) ?? 0) - (finiteNumber(a.area_ha) ?? 0))
    .slice(0, 4)
  const productProfile = asRecord(data.productProfile)
  const cropProfile = asRecord(data.cropProductProfile)
  const useCropProfile = cropProfile.hasCropModelData === true
  const rawProducts = useCropProfile ? cropProfile.products : productProfile.products
  const products = (Array.isArray(rawProducts) ? rawProducts : []).map(asRecord)
    .filter(product => typeof product.series === 'string' && finiteNumber(product.productPotentialScore) !== null)
    .sort((a, b) => (finiteNumber(b.productPotentialScore) ?? 0) - (finiteNumber(a.productPotentialScore) ?? 0))
    .slice(0, 3)
  const figures = [
    ['Erfasste Agrarfläche', format(regional.total_recorded_area_ha, ' ha', 1)],
    ['Geschätzte Betriebe', format(farms.estimated_farm_count)],
    ['Modellierte Traktoren', format(machines.synthetic_tractor_count)],
    ['Precision Farming (Modell)', format(precision === null ? null : precision * 100, ' %', 1)],
  ]
  return (
    <section className="map-assistant-market-profile" aria-label="Regionales Marktprofil">
      <strong>Marktprofil · {region.region}</strong>
      <small>H3-Zelle {region.h3Index}</small>
      <dl className="map-assistant-market-figures">
        {figures.map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
      {crops.length > 0 && (
        <div className="map-assistant-market-crops">
          <strong>Größte Kulturflächen</strong>
          {crops.map(crop => (
            <div key={String(crop.name)}>
              <span>{String(crop.name)}</span><strong>{format(crop.area_ha, ' ha', 1)}</strong>
            </div>
          ))}
        </div>
      )}
      {products.length > 0 && (
        <div className="map-assistant-market-crops">
          <strong>Produktpotenzial · {useCropProfile ? 'nach Kultur' : 'gesamte Region'}</strong>
          {products.map(product => (
            <div key={String(product.series)}>
              <span>John Deere {String(product.series)}</span>
              <strong>{format(product.productPotentialScore, ' Pkt.', 1)}</strong>
            </div>
          ))}
        </div>
      )}
      <button type="button" className="btn primary" onClick={() => onShow(region)}>
        Region auf Karte zeigen
      </button>
      <ProfileDashboard h3Index={region.h3Index} crop={typeof data.crop === 'string' ? data.crop : ''} />
      <small className="map-assistant-note">Agrardaten und synthetisch modellierte Maschinenwerte. Keine realen Kaufabsichten.</small>
    </section>
  )
}
