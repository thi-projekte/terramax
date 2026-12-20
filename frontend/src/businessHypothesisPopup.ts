import type { Map as MapboxMap } from 'mapbox-gl'
import { getBusinessAnalysis } from './businessAnalysisState'
import { getBusinessHypothesis } from './businessHypotheses'
import { getCropAnalysis } from './cropAnalysisState'
import { getProductAnalysis } from './productAnalysisState'
import { fetchEnrichedGeoDetails } from './enrichedGeoLayer'
import { fetchRegionalProducts } from './productGeoLayer'
import { marktpotenzialDerZelle } from './regionalProfileView'
import { renderRegionAssessmentCompact } from './regionKi/regionAssessmentView'
import { buildRegionFacts } from './regionKi/regionFacts'
import './regionalProfile.css'

import {
  assessMarket,
  assessCrop,
  assessProduct,
  assessMetric,
  type RegionalBusinessContext
} from './regionalBusinessAssessment'

export function appendBusinessHypothesis(
  container: HTMLElement,
  map: MapboxMap,
  h3Index: string,
  context: RegionalBusinessContext = {}
) {
  const analysis = getBusinessAnalysis(map)

  const base = getBusinessHypothesis(
    analysis.metric,
    analysis.crop,
    analysis.cropName,
    analysis.series
  )

  const crop = getCropAnalysis(map)
  const product = getProductAnalysis(map)

  const assessment =
    analysis.metric === 'marketPotential'
      ? assessMarket({
          ...context,
          score: context.score ??
            analysis.values?.get(h3Index)
        })
      : analysis.metric === 'cropCategory' ||
        analysis.metric === 'cropType'
        ? assessCrop(
            analysis.cropName,
            crop?.scores.get(h3Index),
            base
          )
        : analysis.metric === 'productPotential' ||
          analysis.metric === 'productFarmCount'
          ? assessProduct(
              analysis.series,
              product?.cells.get(h3Index)
            )
          : assessMetric(
              analysis.metricLabel,
              analysis.values?.get(h3Index),
              analysis.unit ?? '',
              analysis.limits ?? [],
              base
            )

  const section = document.createElement('details')

  section.style.cssText =
    'margin-top:12px;padding:10px;' +
    'border:1px solid #d1d5db;border-radius:7px;' +
    'background:#f8fafc;text-align:left'

  const title = document.createElement('summary')
  title.textContent = 'Regionale Geschäftsanalyse'
  title.style.cssText =
    'font-size:12px;font-weight:bold;' +
    'cursor:pointer;color:#166534'

  section.append(title)

  const status = document.createElement('div')
  status.textContent = assessment.status
  status.style.cssText =
    'font-weight:bold;font-size:12px;' +
    'margin:10px 0;padding:8px;' +
    'border-radius:5px;background:#e2e8f0;' +
    'color:#334155'

  section.append(status)

  function addBlock(heading: string, text: string) {
    const label = document.createElement('strong')
    label.textContent = heading
    label.style.fontSize = '12px'

    const paragraph = document.createElement('p')
    paragraph.textContent = text
    paragraph.style.cssText =
      'font-size:11px;line-height:1.5;margin:4px 0 10px'

    section.append(label, paragraph)
  }

  addBlock('Regionale Datengrundlage', assessment.findings)
  addBlock('Allgemeine Geschäftshypothese', base.hypothesis)
  addBlock('Empfohlene Vertriebsmaßnahme', assessment.action)
  addBlock('Einschränkung', assessment.limitation)

  // #186: KI-Einschätzung der Region, erst beim Aufklappen, damit nicht jeder Klick auf die Karte das LLM fragt
  const ki = document.createElement('div')
  ki.style.cssText = 'margin-top:10px;padding-top:8px;border-top:1px solid #e2e8f0;font-size:11px'
  ki.setAttribute('aria-live', 'polite')
  section.append(ki)
  let gestartet = false
  section.addEventListener('toggle', () => {
    if (!section.open || gestartet) return
    gestartet = true
    void renderRegionAssessmentCompact(ki, async () => {
      const [details, potentialScore, produkte, ebenen] = await Promise.all([
        fetchEnrichedGeoDetails(h3Index),
        // gleiche Quellen wie im Marktprofil, damit beide dieselbe (gecachte) Einschätzung bekommen
        marktpotenzialDerZelle(h3Index).catch(() => null),
        fetchRegionalProducts(h3Index).catch(() => null),
        context.karte ? context.karte().catch(() => null) : null
      ])
      return buildRegionFacts(details, h3Index, {
        potentialScore,
        coverage: context.coverage,
        nearestDealerKm: context.distanceKm,
        knownCustomer: context.customer ?? null
      }, produkte, ebenen)
    })
  })

  container.append(section)
}
