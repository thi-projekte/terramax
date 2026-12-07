import type {
  RegionalBusinessContext
} from './regionalBusinessAssessment'
import {
  appendBusinessHypothesis
} from './businessHypothesisPopup'
import {
  enablePopupScrolling,
  fitPopupIntoMap
} from './popupScrolling'
import {
  appendCropProducts
} from './cropProductPopup'
import {
  appendProductPotential
} from './productPotentialPopup'
import type { Map as MapboxMap } from 'mapbox-gl'
import { getCropAnalysis } from './cropAnalysisState'

function appendCropPotentialOnly(
  container: HTMLElement,
  map: MapboxMap,
  h3Index: string,
): void {
  const analysis = getCropAnalysis(map)
  if (!analysis) return

  const result = analysis.scores.get(h3Index)

  const section = document.createElement('div')
  section.style.cssText =
    'border-top:1px solid #e5e7eb;' +
    'padding-top:14px;margin-top:14px;margin-bottom:12px'

  const title = document.createElement('strong')
  title.textContent = analysis.name + ' – Kulturpotenzial'
  title.style.cssText =
    'display:block;font-size:14px;margin-bottom:12px'

  section.append(title)

  if (!result) {
    const missing = document.createElement('p')
    missing.textContent = 'Keine ausreichenden Kulturdaten'
    section.append(missing)
    container.append(section)
    return
  }

  const fmt = (n: number) =>
    n.toLocaleString('de-DE', {
      maximumFractionDigits: 2
    })

  const hero = document.createElement('div')
  hero.style.cssText =
    'display:flex;align-items:center;gap:14px'

  const points = result.points

  const color =
    points >= 80 ? '#7028a0' :
    points >= 60 ? '#b83280' :
    points >= 40 ? '#e76f51' :
    points >= 20 ? '#f6ad55' :
    '#d4ad50'

  const ring = document.createElement('div')
  ring.style.cssText =
    'width:86px;height:86px;border-radius:50%;' +
    'display:grid;place-items:center;flex-shrink:0;' +
    'background:conic-gradient(' +
    color + ' ' + points + '%,#e5e7eb 0)'

  const inner = document.createElement('div')
  inner.style.cssText =
    'width:70px;height:70px;border-radius:50%;' +
    'background:white;display:flex;' +
    'align-items:center;justify-content:center;' +
    'flex-direction:column'

  const score = document.createElement('strong')
  score.textContent = fmt(points)
  score.style.cssText =
    'font-size:23px;color:' + color

  const scale = document.createElement('small')
  scale.textContent = 'von 100'
  scale.style.color = '#64748b'

  inner.append(score, scale)
  ring.append(inner)

  const info = document.createElement('div')

  const area = document.createElement('strong')
  area.textContent = fmt(result.areaHa) + ' ha'
  area.style.cssText =
    'font-size:17px;display:block;margin-bottom:4px'

  const share = document.createElement('div')
  share.textContent =
    fmt(result.share * 100) + ' % der Agrarfläche'

  const label = document.createElement('small')
  label.textContent = result.areaHa === 0
    ? 'Kein erfasster Anbau'
    : 'Kulturbezogener Flächenindikator'

  label.style.cssText =
    'color:#64748b;display:block;margin-top:5px'

  info.append(area, share, label)
  hero.append(ring, info)
  section.append(hero)

  const source = document.createElement('p')
  source.textContent =
    'INVEKOS 2024 · Modellgewichtung 70/30'
  source.style.cssText =
    'font-size:10px;color:#64748b;margin:10px 0 0'

  section.append(source)
  container.append(section)
}


export function appendCropPotential(
  container: HTMLElement,
  map: MapboxMap,
  h3Index: string,
  context: RegionalBusinessContext = {}
) {
  appendCropPotentialOnly(container, map, h3Index)
  appendProductPotential(container, map, h3Index)
  appendCropProducts(container, map, h3Index)

  appendBusinessHypothesis(
    container, map, h3Index, context
  )

  enablePopupScrolling(container)
  fitPopupIntoMap(container, map)
}
