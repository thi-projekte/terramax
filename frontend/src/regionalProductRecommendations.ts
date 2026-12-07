import { fetchRegionalProducts } from './productGeoLayer'

const APPLICATIONS: Record<string, string> = {
  small_farms: 'Kleinere landwirtschaftliche Betriebe',
  orchard_vineyard: 'Obstbau und Weinbau',
  orchard_specialty_crops: 'Obstbau und Sonderkulturen',
  grassland_livestock_mixed: 'Grünland, Viehhaltung und Mischbetriebe',
  arable_mixed: 'Ackerbau und Mischbetriebe',
  professional_arable: 'Professioneller Ackerbau',
  intensive_arable: 'Intensiver Ackerbau',
  heavy_field_operations: 'Schwere Feldarbeiten',
  large_scale_arable: 'Großflächiger Ackerbau',
  heavy_draft_operations: 'Schwere Zugarbeiten'
}

function format(value: number): string {
  return value.toLocaleString('de-DE', {
    maximumFractionDigits: 2
  })
}

export function addRegionalProductRecommendations(
  container: HTMLElement,
  h3Index: string,
  categories: Record<string, { name: string }>,
  initialCrop = ''
) {
  const section = document.createElement('details')

  section.style.cssText =
    'margin-top:8px;padding:10px;' +
    'border:1px solid #ddd;border-radius:6px'

  const title = document.createElement('summary')
  title.textContent = 'John-Deere-Produktempfehlungen'
  title.style.cssText =
    'cursor:pointer;font-weight:bold;color:#166534'

  const description = document.createElement('p')
  description.textContent =
    'Synthetische Produktaffinitäten der regionalen Betriebe.'

  description.style.cssText =
    'font-size:11px;color:#64748b'

  const label = document.createElement('label')
  label.textContent = 'Kulturkategorie'

  const select = document.createElement('select')
  select.style.cssText =
    'display:block;width:100%;margin:6px 0 12px;' +
    'padding:8px;border:1px solid #ccc;border-radius:6px'

  select.add(new Option('Alle Kulturkategorien', ''))

  for (const [code, category] of Object.entries(categories)
    .sort((a, b) => a[1].name.localeCompare(b[1].name, 'de'))) {

    select.add(new Option(category.name, code))
  }

  if (Object.hasOwn(categories, initialCrop)) {
    select.value = initialCrop
  }

  label.append(select)

  const sortLabel = document.createElement('label')
  sortLabel.textContent = 'Vertriebsstrategie'

  const sort = document.createElement('select')
  sort.style.cssText = select.style.cssText

  sort.add(new Option(
    'Höchste Produktaffinität', 'affinity'
  ))

  sort.add(new Option(
    'Größte Zielgruppe', 'count'
  ))

  sortLabel.append(sort)

  const result = document.createElement('div')

  section.append(title, description, label, sortLabel, result)
  container.append(section)

  let loaded = false
  let requestId = 0

  async function load() {
    const currentRequest = ++requestId

    result.textContent = 'Produktempfehlungen werden geladen ...'
    select.disabled = true
    sort.disabled = true

    try {
      const data = await fetchRegionalProducts(
        h3Index,
        select.value || undefined
      )

      if (currentRequest !== requestId) return

      result.replaceChildren()

      if (!data.hasModelData) {
        result.textContent =
          'Keine regionalen Produktmodelldaten verfügbar.'
        return
      }

      if (select.value && data.hasCropModelData === false) {
        result.textContent =
          'Keine synthetischen Betriebsprofile für diese Kultur.'
        return
      }

      if (!data.products.length) {
        result.textContent =
          'Keine synthetischen Produktzuordnungen verfügbar.'
        return
      }

      const ranked = [...data.products].sort((a, b) =>
        sort.value === 'affinity'
          ? b.meanAffinityScore - a.meanAffinityScore ||
            b.syntheticFarmCount - a.syntheticFarmCount
          : b.syntheticFarmCount - a.syntheticFarmCount ||
            b.meanAffinityScore - a.meanAffinityScore
      )

      const bestAffinity = Math.max(
        ...ranked.map(p => p.meanAffinityScore)
      )

      const largestGroup = Math.max(
        ...ranked.map(p => p.syntheticFarmCount)
      )

      for (const product of ranked) {
        const card = document.createElement('div')

        card.style.cssText =
          'margin-top:8px;padding:10px;border-radius:7px;' +
          'border:1px solid #d1d5db;background:#f8fafc'

        const heading = document.createElement('strong')

        heading.textContent = 'John Deere ' + product.series
        heading.style.color = '#166534'

        card.append(heading)

        function addBadge(text: string) {
          const badge = document.createElement('p')
          badge.textContent = text
          badge.style.cssText =
            'font-size:11px;font-weight:bold;' +
            'color:#166534;background:#dcfce7;' +
            'padding:4px 7px;border-radius:4px'
          card.append(badge)
        }

        if (product.meanAffinityScore === bestAffinity) {
          addBadge('Höchste modellierte Affinität')
        }

        if (product.syntheticFarmCount === largestGroup) {
          addBadge('Größte modellierte Zielgruppe')
        }

        function addRow(text: string) {
          const p = document.createElement('p')
          p.textContent = text
          p.style.cssText = 'font-size:12px;margin:6px 0'
          card.append(p)
        }

        addRow(
          'Allgemeiner Einsatzbereich: ' +
          (APPLICATIONS[product.application] ??
          product.application)
        )

        addRow(
          format(product.syntheticFarmCount) +
          (product.syntheticFarmCount === 1
            ? ' synthetisch zugeordneter Betrieb'
            : ' synthetisch zugeordnete Betriebe')
        )

        addRow(
          'Ø Produktaffinität: ' +
          format(product.meanAffinityScore) + ' / 100'
        )

        if (select.value) {
          addRow(
            'Modellzuordnung für ' +
            (categories[select.value]?.name ?? select.value) +
            ' anhand von Kultur, Betriebsgröße und Leistungsklasse.'
          )
        }

        const share = product.cropFarmShare ??
          product.regionalFarmShare

        if (share !== undefined) {
          addRow(
            'Anteil der modellierten Betriebe: ' +
            format(share * 100) + ' %'
          )
        }

        if (product.productPotentialScore !== undefined) {
          addRow(
            'Regionales Produktpotenzial: ' +
            format(product.productPotentialScore) + ' / 100'
          )
        }

        const bar = document.createElement('div')
        bar.style.cssText =
          'height:7px;background:#e5e7eb;' +
          'border-radius:8px;overflow:hidden'

        const fill = document.createElement('div')
        fill.style.cssText =
          'height:100%;background:#367c2b;' +
          'border-radius:8px;width:' +
          product.meanAffinityScore + '%'

        bar.append(fill)
        card.append(bar)
        result.append(card)
      }

      const note = document.createElement('p')

      note.textContent =
        'Modellierte Produktaffinitäten, keine realen ' +
        'Kaufabsichten oder verbindlichen Empfehlungen. ' +
        'Technische Eignung und Produktverfügbarkeit prüfen.'

      note.style.cssText =
        'font-size:11px;color:#64748b;line-height:1.5'

      result.append(note)

    } catch {
      result.textContent =
        'Produktdaten konnten nicht geladen werden.'

      const retry = document.createElement('button')
      retry.textContent = 'Erneut versuchen'
      retry.onclick = () => void load()
      result.append(retry)

    } finally {
      if (currentRequest === requestId) {
        select.disabled = false
        sort.disabled = false
      }
    }
  }

  section.addEventListener('toggle', () => {
    if (section.open && !loaded) {
      loaded = true
      void load()
    }
  })

  select.onchange = () => void load()
  sort.onchange = () => void load()
}
