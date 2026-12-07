import type { Map as MapboxMap } from 'mapbox-gl'
import { getActiveCropCategory } from './activeCropCategory'
import { fetchRegionalProducts } from './productGeoLayer'

export function appendCropProducts(
  container: HTMLElement,
  map: MapboxMap,
  h3Index: string
) {
  const crop = getActiveCropCategory(map)

  if (!crop) return

  container.dataset.activeCropCategory = crop

  const section = document.createElement('div')
  section.style.cssText =
    'margin-top:12px;padding-top:12px;' +
    'border-top:1px solid #e5e7eb'

  const title = document.createElement('strong')
  title.textContent = 'John-Deere-Produktempfehlungen'
  title.style.color = '#166534'

  const result = document.createElement('div')
  result.style.fontSize = '12px'
  result.textContent = 'Produktdaten werden geladen ...'

  section.append(title, result)
  container.append(section)

  void fetchRegionalProducts(h3Index, crop)
    .then(data => {
      if (getActiveCropCategory(map) !== crop) {
        section.remove()
        return
      }

      result.replaceChildren()

      if (!data.hasModelData) {
        result.textContent = 'Keine Produktmodelldaten.'
        return
      }

      if (!data.products.length) {
        result.textContent =
          'Keine synthetischen Produktzuordnungen für diese Kultur.'
        return
      }

      const byAffinity = [...data.products].sort(
        (a, b) => b.meanAffinityScore - a.meanAffinityScore
      )

      const byCount = [...data.products].sort(
        (a, b) => b.syntheticFarmCount - a.syntheticFarmCount
      )

      const bestAffinity = byAffinity[0]
      const largestGroup = byCount[0]

      const selected = [...new Map(
        [
          bestAffinity,
          largestGroup,
          ...byAffinity
        ].map(p => [p.series, p])
      ).values()].slice(0, 3)

      for (const product of selected) {
        const item = document.createElement('div')

        item.style.cssText =
          'padding:8px;margin-top:6px;' +
          'border-radius:6px;background:#f8fafc;' +
          'border:1px solid #e2e8f0'

        const heading = document.createElement('strong')
        heading.textContent = 'John Deere ' + product.series
        heading.style.color = '#166534'

        const info = document.createElement('div')
        info.style.marginTop = '4px'

        info.textContent =
          product.syntheticFarmCount +
          (product.syntheticFarmCount === 1
            ? ' Betrieb'
            : ' Betriebe') +
          ' · Affinität ' +
          product.meanAffinityScore.toLocaleString('de-DE', {
            maximumFractionDigits: 1
          }) + '/100'

        item.append(heading, info)

        const reasons: string[] = []

        if (product.series === bestAffinity.series) {
          reasons.push('Höchste modellierte Affinität')
        }

        if (product.series === largestGroup.series) {
          reasons.push('Größte modellierte Zielgruppe')
        }

        if (reasons.length) {
          const reason = document.createElement('small')
          reason.textContent = reasons.join(' · ')
          reason.style.color = '#166534'
          item.append(reason)
        }

        result.append(item)
      }

      const note = document.createElement('p')
      note.textContent =
        'Synthetische Zuordnungen – keine realen Kaufabsichten.'
      note.style.cssText =
        'font-size:10px;color:#64748b;margin:8px 0'

      result.append(note)
    })
    .catch(() => {
      result.textContent =
        'Produktempfehlungen konnten nicht geladen werden.'
    })
}
