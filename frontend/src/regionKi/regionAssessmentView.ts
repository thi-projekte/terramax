// Abschnitt „Potenzial & Hypothese“ im regionalen Marktprofil (#186). Zeigt sofort die regelbasierte
// Einschätzung (regionalBusinessAssessment.ts) und ersetzt sie durch die KI-Einschätzung, sobald diese da ist.
// Ist die KI aus, nicht erreichbar oder die Antwort unbrauchbar, bleibt die regelbasierte Einschätzung stehen.
// Die KI-Einschätzung trägt die Kennzeichnung aus #27 (gleiche Klassen wie KiHinweis.tsx, hier ohne React).
import { getBusinessHypothesis } from '../businessHypotheses'
import { KI_ERKLAERUNG, KI_ICON, KI_TEXT } from '../ki/ki'
import '../ki/KiHinweis.css'
import '../konfidenz/Konfidenz.css'
import { assessMarket } from '../regionalBusinessAssessment'
import { fetchRegionAssessment, type ProduktVorschlag, type RegionAssessment, type Stufe } from './regionAssessment'
import type { RegionFacts } from './regionFacts'

let tooltipNr = 0

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

/** DOM-Variante von <KiHinweis quelle=…/>; Tooltip per Hover und Fokus (CSS), Escape schließt ihn. */
export function kiHinweisElement(quelle?: string): HTMLElement {
  const hinweis = el('span', 'ki-hinweis')
  const anker = el('span', 'ki-hinweis-anker')
  const marke = el('button', 'ki-hinweis-marke')
  marke.type = 'button'
  const id = `region-ki-tooltip-${++tooltipNr}`
  marke.setAttribute('aria-describedby', id)
  const icon = el('span', 'ki-hinweis-icon', KI_ICON)
  icon.setAttribute('aria-hidden', 'true')
  marke.append(icon, KI_TEXT)
  const tooltip = el('span', 'ki-hinweis-tooltip', KI_ERKLAERUNG)
  tooltip.setAttribute('role', 'tooltip')
  tooltip.id = id
  marke.onclick = () => anker.classList.toggle('ki-hinweis-offen')
  marke.onkeydown = event => {
    if (event.key === 'Escape') anker.classList.add('ki-hinweis-zu')
  }
  marke.onfocus = marke.onmouseenter = () => anker.classList.remove('ki-hinweis-zu')
  anker.append(marke, tooltip)
  hinweis.append(anker)
  if (quelle) hinweis.append(el('span', 'ki-hinweis-quelle', `basierend auf ${quelle}`))
  return hinweis
}

const BALKEN: Record<Stufe, number> = { hoch: 3, mittel: 2, niedrig: 1 }

function konfidenz(level: Stufe, grund: string): HTMLElement {
  const box = el('div', 'konfidenz')
  const balken = el('span', 'konfidenz-balken')
  balken.setAttribute('aria-hidden', 'true')
  for (let nr = 1; nr <= 3; nr++) balken.append(el('span', nr <= BALKEN[level] ? 'an' : ''))
  const stufe = el('p', 'konfidenz-stufe')
  stufe.append(el('span', 'konfidenz-label', 'Konfidenz:'), ' ', balken, ' ', el('strong', '', level))
  box.append(stufe, el('p', 'konfidenz-grund', grund))
  return box
}

function block(parent: HTMLElement, titel: string, text: string) {
  const wrap = el('div', 'mp-ki-block')
  wrap.append(el('span', 'cap', titel), el('p', '', text))
  parent.append(wrap)
}

const POTENZIAL_TAG: Record<Stufe, string> = { hoch: 'tag good', mittel: 'tag', niedrig: 'tag warn' }

const ANLAESSE = ['Ersatz', 'Upsell', 'Neukunden'] as const

/** Nach Anlass gruppiert, Reihenfolge der Antwort innerhalb der Gruppe; unbekannte Anlässe zuletzt. */
export function nachAnlass(vorschlaege: readonly ProduktVorschlag[]): [string, ProduktVorschlag[]][] {
  const gruppen = new Map<string, ProduktVorschlag[]>()
  for (const a of ANLAESSE) gruppen.set(a, [])
  for (const p of vorschlaege) {
    const liste = gruppen.get(p.occasion) ?? []
    liste.push(p)
    gruppen.set(p.occasion, liste)
  }
  return [...gruppen].filter(([, liste]) => liste.length > 0)
}

/** Ausführlich (Marktprofil): je Anlass Baureihe, Begründung und was zuerst zu prüfen ist. */
function produkte(body: HTMLElement, vorschlaege: readonly ProduktVorschlag[]) {
  if (!vorschlaege.length) return
  const wrap = el('div', 'mp-ki-block mp-ki-products')
  wrap.append(el('span', 'cap', 'Passende John-Deere-Produkte'))
  for (const [anlass, liste] of nachAnlass(vorschlaege)) {
    wrap.append(el('span', 'tag mp-ki-occasion', anlass))
    const ol = el('ol')
    for (const p of liste) {
      const li = el('li')
      li.append(el('strong', '', `John Deere ${p.series}`), el('p', '', p.reason))
      if (p.check) {
        const pruefen = el('p', 'small muted')
        pruefen.append(el('strong', '', 'Zuerst prüfen: '), p.check)
        li.append(pruefen)
      }
      ol.append(li)
    }
    wrap.append(ol)
  }
  body.append(wrap)
}

/** Kurz (Popup): je Anlass nur die Baureihen, z. B. „Ersatz: 6M, 5ML · Neukunden: 5GF“. */
function produktNamen(body: HTMLElement, vorschlaege: readonly ProduktVorschlag[]) {
  if (!vorschlaege.length) return
  const wrap = el('div', 'mp-ki-block')
  wrap.append(
    el('span', 'cap', 'Passende John-Deere-Produkte'),
    el('p', '', nachAnlass(vorschlaege).map(([a, liste]) => `${a}: ${liste.map(p => p.series).join(', ')}`).join(' · '))
  )
  body.append(wrap)
}

function zeigeKi(body: HTMLElement, a: RegionAssessment) {
  body.replaceChildren()
  const kopf = el('div', 'row mp-ki-head')
  kopf.append(
    el('span', POTENZIAL_TAG[a.potentialLevel] ?? 'tag', `Potenzial ${a.potentialLevel}`),
    kiHinweisElement('den Daten dieser Region')
  )
  body.append(kopf)
  block(body, 'Potenzialeinschätzung', a.potential)
  block(body, 'Geschäftshypothese', a.hypothesis)
  block(body, 'Empfohlene Vertriebsmaßnahme', a.action)
  produkte(body, a.products ?? [])
  block(body, 'Einschränkung', a.limitation)
  if (a.basedOn.length) {
    const details = el('details', 'mp-ki-basis')
    details.append(el('summary', '', `Datengrundlage (${a.basedOn.length})`))
    const liste = el('ul')
    for (const fakt of a.basedOn) liste.append(el('li', '', fakt))
    details.append(liste)
    body.append(details)
  }
  body.append(konfidenz(a.confidence.level, a.confidence.reason))
}

function zeigeRegeln(body: HTMLElement, facts: RegionFacts, status: string) {
  const regel = assessMarket({
    score: facts.market.potentialScore,
    coverage: facts.market.coverage,
    customer: facts.market.knownCustomer ?? undefined,
    distanceKm: facts.market.nearestDealerKm
  })
  const basis = getBusinessHypothesis('marketPotential')
  body.replaceChildren()
  const kopf = el('div', 'row mp-ki-head')
  kopf.append(el('span', 'tag', regel.status))
  body.append(kopf)
  block(body, 'Regionale Datengrundlage', regel.findings)
  block(body, 'Allgemeine Geschäftshypothese', basis.hypothesis)
  block(body, 'Empfohlene Vertriebsmaßnahme', regel.action)
  block(body, 'Einschränkung', regel.limitation)
  const hinweis = el('p', 'small muted mp-note mp-ki-status', status)
  hinweis.setAttribute('role', 'status')
  body.append(hinweis)
}

/**
 * Füllt body mit der Einschätzung zur Region: erst regelbasiert, dann (wenn verfügbar) KI-generiert.
 * @returns Promise, das erfüllt ist, sobald die endgültige Anzeige steht (für Tests)
 */
export function renderRegionAssessment(body: HTMLElement, facts: RegionFacts): Promise<'ki' | 'regeln'> {
  zeigeRegeln(body, facts, `${KI_ICON} KI-Einschätzung für diese Region wird erstellt …`)
  body.setAttribute('aria-busy', 'true')
  return fetchRegionAssessment(facts)
    .then(a => {
      zeigeKi(body, a)
      return 'ki' as const
    })
    .catch(() => {
      zeigeRegeln(body, facts, 'Regelbasierte Einschätzung: Die KI-Einschätzung ist gerade nicht verfügbar.')
      return 'regeln' as const
    })
    .finally(() => body.removeAttribute('aria-busy'))
}

/**
 * Kurzfassung für das Zell-Popup der Karte: Potenzialstufe, Einschätzung und Hypothese. Die regelbasierten Texte
 * stehen im Popup schon darüber; ohne KI erscheint hier nur ein Hinweis.
 * @param facts wird erst aufgerufen, wenn das Popup die Einschätzung anzeigen soll (Klick auf den Abschnitt)
 */
export function renderRegionAssessmentCompact(
  body: HTMLElement,
  facts: () => Promise<RegionFacts>
): Promise<'ki' | 'regeln'> {
  const laden = el('p', 'small muted mp-ki-status', `${KI_ICON} KI-Einschätzung für diese Region wird erstellt …`)
  laden.setAttribute('role', 'status')
  body.replaceChildren(laden)
  body.setAttribute('aria-busy', 'true')
  return facts()
    .then(fetchRegionAssessment)
    .then(a => {
      body.replaceChildren()
      const kopf = el('div', 'row mp-ki-head')
      kopf.append(
        el('span', POTENZIAL_TAG[a.potentialLevel] ?? 'tag', `Potenzial ${a.potentialLevel}`),
        kiHinweisElement()
      )
      body.append(kopf)
      block(body, 'KI-Potenzialeinschätzung', a.potential)
      block(body, 'Geschäftshypothese für diese Region', a.hypothesis)
      produktNamen(body, a.products ?? [])
      body.append(
        el('p', 'small muted mp-note', 'Begründungen, Maßnahme, Datengrundlage und Konfidenz: im Regionalen Marktprofil.')
      )
      return 'ki' as const
    })
    .catch(() => {
      const hinweis = el('p', 'small muted mp-note mp-ki-status', 'KI-Einschätzung gerade nicht verfügbar. Es gilt die regelbasierte Einschätzung oben.')
      hinweis.setAttribute('role', 'status')
      body.replaceChildren(hinweis)
      return 'regeln' as const
    })
    .finally(() => body.removeAttribute('aria-busy'))
}
