import type { Map as MapboxMap } from 'mapbox-gl'
import { getProductAnalysis } from './productAnalysisState'

export function appendProductPotential(
  container: HTMLElement,
  map: MapboxMap,
  h3Index: string
) {
  const analysis = getProductAnalysis(map)

  if (!analysis) return

  const cell = analysis.cells.get(h3Index)

  const section = document.createElement('div')
  section.style.cssText =
    'margin-top:12px;padding-top:12px;' +
    'border-top:1px solid #e5e7eb;text-align:center'

  const heading = document.createElement('strong')
  heading.textContent =
    'John Deere ' + analysis.series + ' – Produktpotenzial'

  section.append(heading)
  container.append(section)

  function addText(text: string, style = '') {
    const p = document.createElement('p')
    p.textContent = text
    p.style.cssText = 'margin:5px 0;' + style
    section.append(p)
  }

  if (!cell?.hasModelData) {
    addText(
      'Keine regionalen Produktmodelldaten verfügbar.',
      'color:#64748b;font-size:12px'
    )
    return
  }

  const score = cell.productPotentialScore

  if (score === null) {
    addText('Produktpotenzial nicht verfügbar.')
    return
  }

  const color = score >= 80
    ? '#166534'
    : score >= 60
      ? '#367c2b'
      : score >= 40
        ? '#e76f51'
        : '#f6ad55'

  const layout = document.createElement('div')
  layout.style.cssText =
    'display:flex;align-items:center;' +
    'justify-content:center;gap:14px;margin:12px 0'

  const ring = document.createElement('div')
  ring.style.cssText =
    'width:86px;height:86px;flex-shrink:0;' +
    'border-radius:50%;display:grid;place-items:center;' +
    `background:conic-gradient(${color} ${score}%,` +
    '#e5e7eb 0)'

  const inner = document.createElement('div')
  inner.style.cssText =
    'width:69px;height:69px;border-radius:50%;' +
    'background:white;display:flex;' +
    'flex-direction:column;justify-content:center;' +
    'align-items:center'

  const number = document.createElement('strong')
  number.textContent = score.toLocaleString('de-DE', {
    maximumFractionDigits: 1
  })

  number.style.cssText =
    `font-size:23px;color:${color}`

  const unit = document.createElement('small')
  unit.textContent = 'von 100'
  unit.style.color = '#64748b'

  inner.append(number, unit)
  ring.append(inner)

  const facts = document.createElement('div')

  const count = document.createElement('strong')
  count.textContent =
    (cell.syntheticFarmCount ?? 0)
      .toLocaleString('de-DE') +
    (cell.syntheticFarmCount === 1 ? ' Betrieb' : ' Betriebe')

  count.style.fontSize = '16px'

  const label = document.createElement('p')
  label.textContent = 'Synthetisch zugeordnet'
  label.style.cssText =
    'font-size:11px;color:#64748b;margin:4px 0'

  facts.append(count, label)

  if (cell.regionalFarmShare !== null) {
    const share = document.createElement('p')

    share.textContent =
      (cell.regionalFarmShare * 100)
        .toLocaleString('de-DE', {
          maximumFractionDigits: 1
        }) + ' % der modellierten Betriebe'

    share.style.cssText =
      'font-size:11px;margin:4px 0'

    facts.append(share)
  }

  layout.append(ring, facts)
  section.append(layout)

  if (cell.meanAffinityScore !== null) {
    addText(
      'Ø Produktaffinität: ' +
      cell.meanAffinityScore.toLocaleString('de-DE', {
        maximumFractionDigits: 1
      }) + ' / 100'
    )
  }

  if (cell.syntheticFarmCount === 0) {
    addText(
      'Keine synthetische Zuordnung zu dieser Baureihe.'
    )
  }

  addText(
    'NVIDIA Data Designer / Python – synthetisches Modell',
    'font-size:10px;color:#64748b'
  )

  addText(
    'Keine tatsächlichen Kunden oder Kaufabsichten.',
    'font-size:10px;color:#64748b'
  )
}
