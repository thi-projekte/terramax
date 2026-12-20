import type { MapLayerFacts } from './regionKi/mapLayers'
import type { BusinessHypothesis } from './businessHypotheses'

export type RegionalBusinessContext = {
  score?: number | null
  coverage?: number | null
  customer?: boolean
  distanceKm?: number | null
  /** #186: was die übrigen Kartenebenen zur Zelle zeigen, erst bei Bedarf berechnet */
  karte?: () => Promise<MapLayerFacts | null>
}

type Assessment = {
  status: string
  findings: string
  action: string
  limitation: string
}

function fmt(value: number): string {
  return value.toLocaleString('de-DE', {
    maximumFractionDigits: 2
  })
}

export function assessMarket(
  context: RegionalBusinessContext
): Assessment {
  const { score, coverage, customer, distanceKm } = context

  const limitation =
    'Modell- und Beispieldaten. Keine bestätigte Marktlücke oder Kaufabsicht.'

  if (score == null) {
    return {
      status: 'Datengrundlage prüfen',
      findings: 'Für diese Region liegt keine ausreichende Marktpotenzialbewertung vor.',
      action: 'Weitere Regional- und Kundeninformationen erheben.',
      limitation
    }
  }

  const findings = [
    'Marktpotenzial: ' + fmt(score) + ' von 100 Punkten.',
    coverage != null
      ? 'Marktabdeckung: ' + coverage + ' von 3.'
      : 'Marktabdeckung nicht verfügbar.',
    distanceKm != null
      ? 'Nächster JD-Händler: rund ' + fmt(distanceKm) + ' km Luftlinie.'
      : ''
  ].filter(Boolean).join(' ')

  if (score < 40) {
    return {
      status: 'Niedrige strukturelle Priorität',
      findings,
      action: 'Region zunächst beobachten und zusätzliche Informationen erheben. Keine umfangreiche Vertriebskampagne allein aus diesem Index ableiten.',
      limitation
    }
  }

  if (customer === true) {
    return {
      status: 'Bestehende Kundenbeziehung prüfen',
      findings,
      action: 'Hinterlegte Kundenbeziehungen prüfen und mögliche Service-, Ersatzbeschaffungs- oder Ergänzungsangebote untersuchen.',
      limitation
    }
  }

  if (distanceKm != null && distanceKm > 120) {
    return {
      status: 'Händlerreichweite eingeschränkt',
      findings,
      action: 'Zunächst Händlerreichweite, Serviceversorgung und mögliche regionale Vertriebspartner untersuchen.',
      limitation
    }
  }

  if (
    score >= 60 &&
    coverage != null &&
    coverage <= 1 &&
    customer === false
  ) {
    return {
      status: 'Potenzielle Marktlücke',
      findings,
      action: 'Region für Neukundengewinnung priorisieren. Tatsächliche Kundenstruktur prüfen und gezielte Händlerkampagnen vorbereiten.',
      limitation
    }
  }

  if (score >= 60 && coverage != null && coverage >= 2) {
    return {
      status: 'Attraktiver, bereits abgedeckter Markt',
      findings,
      action: 'Bestehende Händlerstrukturen nutzen und zusätzliche Vertriebsmöglichkeiten innerhalb des Gebiets untersuchen.',
      limitation
    }
  }

  return {
    status: score >= 60
      ? 'Hohes strukturelles Marktpotenzial'
      : 'Mittlere Vertriebspriorität',
    findings,
    action: 'Gezielte Marktanalyse durchführen und Kundenbedarf vor umfangreicheren Vertriebsmaßnahmen überprüfen.',
    limitation
  }
}

export function assessCrop(
  name: string,
  crop: {
    points: number
    areaHa: number
    share: number
  } | undefined,
  base: BusinessHypothesis
): Assessment {

  if (!crop) {
    return {
      status: 'Keine ausreichenden Kulturdaten',
      findings: 'Die ausgewählte Kultur kann regional nicht bewertet werden.',
      action: 'Datengrundlage und tatsächliche Anbaustruktur prüfen.',
      limitation: base.limitation
    }
  }

  const findings =
    fmt(crop.areaHa) + ' ha ' + name +
    ', entsprechend ' + fmt(crop.share * 100) +
    ' % der erfassten Agrarfläche. Kulturpotenzial: ' +
    fmt(crop.points) + ' von 100 Punkten.'

  if (crop.areaHa === 0) {
    return {
      status: 'Kein erfasster Anbau',
      findings,
      action: 'Keine kulturspezifische Produktkampagne allein für diese Region ableiten.',
      limitation: base.limitation
    }
  }

  if (crop.points >= 80) {
    return {
      status: 'Sehr attraktives kulturspezifisches Zielgebiet',
      findings,
      action: 'Region für kulturspezifische Vertriebsaktivitäten priorisieren. ' +
        base.action,
      limitation: base.limitation
    }
  }

  if (crop.points >= 60) {
    return {
      status: 'Hohes Kulturpotenzial',
      findings,
      action: 'Gezielte regionale Produktberatung vorbereiten. ' +
        base.action,
      limitation: base.limitation
    }
  }

  if (crop.points >= 40) {
    return {
      status: 'Mittleres Kulturpotenzial',
      findings,
      action: 'Selektive Kundenansprache prüfen. ' + base.action,
      limitation: base.limitation
    }
  }

  return {
    status: 'Geringes Kulturpotenzial',
    findings,
    action: 'Kulturspezifische Kampagnen nachrangig behandeln und konkrete Einzelbedarfe prüfen.',
    limitation: base.limitation
  }
}

export function assessProduct(
  series: string,
  cell: {
    hasModelData: boolean
    syntheticFarmCount: number | null
    productPotentialScore: number | null
    meanAffinityScore: number | null
  } | undefined
): Assessment {

  const limitation =
    'Synthetische Zuordnungen, keine identifizierten Kunden. Technische Eignung und Produktverfügbarkeit separat prüfen.'

  if (!cell?.hasModelData) {
    return {
      status: 'Keine Produktmodelldaten',
      findings: 'Für diese Region fehlen synthetische Produktinformationen.',
      action: 'Weitere Informationen zur regionalen Betriebsstruktur erheben.',
      limitation
    }
  }

  const count = cell.syntheticFarmCount

  if (count === null) {
    return {
      status: 'Unvollständige Produktdaten',
      findings: 'Die Anzahl zugeordneter Betriebe ist unbekannt.',
      action: 'Keine unmittelbare Produktkampagne ableiten.',
      limitation
    }
  }

  if (count === 0) {
    return {
      status: 'Keine synthetische Produktzuordnung',
      findings: 'Kein modellierter Betrieb wurde John Deere ' +
        series + ' primär zugeordnet.',
      action: 'Andere Baureihen und tatsächlichen Kundenbedarf prüfen.',
      limitation
    }
  }

  const affinity = cell.meanAffinityScore
  const score = cell.productPotentialScore

  const findings =
    count + (count === 1 ? ' modellierter Betrieb' : ' modellierte Betriebe') +
    ' für John Deere ' + series + '. ' +
    'Ø Affinität: ' +
    (affinity === null ? 'unbekannt' : fmt(affinity) + '/100') +
    '. Produktpotenzial: ' +
    (score === null ? 'unbekannt' : fmt(score) + '/100') + '.'

  if (count < 5) {
    return {
      status: 'Kleine modellierte Zielgruppe',
      findings,
      action: 'Gezielte Bedarfsermittlung prüfen. Trotz eines möglicherweise hohen relativen Index keine breit angelegte Kampagne allein aus wenigen Zuordnungen ableiten.',
      limitation
    }
  }

  if (count >= 15 && affinity != null && affinity >= 80) {
    return {
      status: 'Größere Zielgruppe mit hoher Affinität',
      findings,
      action: 'Regionale Produktvorführungen und Händlerkampagnen für John Deere ' +
        series + ' prüfen.',
      limitation
    }
  }

  if (affinity != null && affinity >= 80) {
    return {
      status: 'Hohe modellierte Produktaffinität',
      findings,
      action: 'Gezielte Produktberatung und passende Fahrzeugkonfigurationen untersuchen.',
      limitation
    }
  }

  if (count >= 15) {
    return {
      status: 'Breite modellierte Zielgruppe',
      findings,
      action: 'Regionale Nachfrage untersuchen und alternative Baureihen vergleichen, bevor eine Kampagne priorisiert wird.',
      limitation
    }
  }

  return {
    status: 'Selektives Produktpotenzial',
    findings,
    action: 'Konkrete Maschinenanforderungen und alternative Produkte prüfen.',
    limitation
  }
}

export function assessMetric(
  label: string,
  value: number | undefined,
  unit: string,
  limits: number[],
  base: BusinessHypothesis
): Assessment {

  if (value === undefined || !Number.isFinite(value)) {
    return {
      status: 'Keine ausreichenden Daten',
      findings: label + ' ist für diese Region nicht verfügbar.',
      action: 'Weitere Informationen erheben.',
      limitation: base.limitation
    }
  }

  const level = limits.filter(limit => value >= limit).length

  const levels = [
    'Sehr niedriger Kennzahlenbereich',
    'Niedriger Kennzahlenbereich',
    'Mittlerer Kennzahlenbereich',
    'Hoher Kennzahlenbereich',
    'Sehr hoher Kennzahlenbereich'
  ]

  return {
    status: levels[level] ?? 'Regionale Kennzahl',
    findings: label + ': ' + fmt(value) + ' ' + unit +
      '. Einordnung anhand der Kartenlegende.',
    action: level >= 3
      ? 'Die hohen regionalen Werte gezielt untersuchen. ' +
        base.action
      : level >= 2
        ? 'Region selektiv untersuchen. ' + base.action
        : 'Die niedrigen regionalen Werte berücksichtigen. ' +
          base.action,
    limitation: base.limitation
  }
}
