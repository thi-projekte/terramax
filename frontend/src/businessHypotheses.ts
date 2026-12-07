export type BusinessHypothesis = {
  hypothesis: string
  action: string
  limitation: string
}

function h(
  hypothesis: string,
  action: string,
  limitation: string
): BusinessHypothesis {
  return { hypothesis, action, limitation }
}

const SYNTHETIC =
  'Synthetische Modellwerte, keine realen Kunden- oder Kaufdaten.'

const FARM =
  'Regional geschätzte Betriebszahlen, keine identifizierten Kunden.'

const CLIMATE =
  'Langjährige Klimamittelwerte, keine aktuelle Wetter- oder Dürreprognose.'

const CROP =
  'Anbauflächen zeigen keine konkreten Investitionsabsichten.'

const TERRAIN =
  'Regionale Mittelwerte ersetzen keine Prüfung einzelner Flächen.'

const METRIC_HYPOTHESES: Record<string, BusinessHypothesis> = {

  marketPotential: h(
    'Regionen mit hoher Agrarfläche, vielen Betrieben und großem modelliertem Maschinenbestand können ein attraktives Marktumfeld darstellen.',
    'Regionen priorisieren und gemeinsam mit der Händlerabdeckung auf Vertriebslücken prüfen.',
    'Relativer Modellindex, keine Umsatz- oder Absatzprognose.'
  ),

  totalAreaHa: h(
    'Eine große landwirtschaftlich genutzte Fläche kann mit einem höheren regionalen Mechanisierungsbedarf verbunden sein.',
    'Vertriebsgebiete mit hoher Agrarfläche für Händlerkampagnen untersuchen.',
    CROP
  ),

  cropCategory: h(
    'Die regionale Kulturstruktur kann Hinweise auf geeignete Produktsegmente liefern.',
    'Produktempfehlungen und passende Einsatzbereiche untersuchen.',
    CROP
  ),

  cropType: h(
    'Die Konzentration einzelner Kulturarten kann auf spezialisierte landwirtschaftliche Anwendungen hinweisen.',
    'Kulturspezifische Anforderungen und geeignete Maschinen prüfen.',
    CROP
  ),

  estimatedFarmCount: h(
    'Regionen mit vielen Hauptbetrieben können eine größere potenzielle Kundengruppe aufweisen.',
    'Außendienstbesuche und regionale Kundenveranstaltungen priorisieren.',
    FARM
  ),

  agriculturalFarmCount: h(
    'Eine hohe Betriebsdichte kann eine breite Zielgruppe für Maschinen und Dienstleistungen darstellen.',
    'Regionale Kundengewinnung und Händlerreichweite planen.',
    FARM
  ),

  mountainFarmCount: h(
    'Viele Bergbauernbetriebe können auf Bedarf an kompakten und geländeangepassten Maschinen hinweisen.',
    'Geeignete Fahrzeugkonfigurationen und Hangtauglichkeit prüfen.',
    FARM
  ),

  cattleFarmCount: h(
    'Eine hohe Konzentration von Rinderbetrieben kann Chancen für Grünland-, Futter- und Hoftechnik schaffen.',
    'Produktvorführungen für Futterwirtschaft und Hofarbeiten organisieren.',
    FARM
  ),

  cattleLivestockUnits: h(
    'Ein hoher regionaler Rinderbestand kann mit intensiveren Fütterungs- und Transportarbeiten verbunden sein.',
    'Frontlader-, Transport- und Futtertechnikbedarf untersuchen.',
    FARM
  ),

  areaPerFarmHa: h(
    'Eine größere durchschnittliche Agrarfläche je Hauptbetrieb kann auf höhere Anforderungen an Flächenleistung hinweisen.',
    'Leistungsstärkere Maschinen und Wirtschaftlichkeitsberatungen prüfen.',
    'Regionaler Quotient, keine gemessene Betriebsgrößenverteilung.'
  ),

  syntheticTractorCount: h(
    'Ein hoher modellierter Traktorenbestand kann auf ein interessantes Service- und Ersatzbeschaffungsumfeld hinweisen.',
    'Servicekampagnen und mögliche Ersatzinvestitionen untersuchen.',
    SYNTHETIC
  ),

  tractorsPerFarm: h(
    'Eine hohe modellierte Traktorenzahl je Betrieb kann auf unterschiedliche Maschineneinsatzbereiche hinweisen.',
    'Flottenberatung und ergänzende Fahrzeugkonfigurationen anbieten.',
    SYNTHETIC
  ),

  tractorsUpTo40Kw: h(
    'Viele modellierte Traktoren kleiner Leistungsklassen können auf kompakte Maschinenanwendungen hinweisen.',
    'Kompakt- und Universaltraktoren für kleinere Betriebe prüfen.',
    SYNTHETIC
  ),

  tractors41To60Kw: h(
    'Eine hohe Konzentration dieser Leistungsklasse kann Chancen im Segment kleinerer Universaltraktoren anzeigen.',
    'Produktvorführungen für vielseitige Hof- und Feldarbeiten planen.',
    SYNTHETIC
  ),

  tractors61To100Kw: h(
    'Viele modellierte Traktoren dieser Leistungsklasse können auf ein breites Einsatzspektrum mittlerer Universaltraktoren hinweisen.',
    'Mittlere Produktsegmente und passende Ausstattungsvarianten untersuchen.',
    SYNTHETIC
  ),

  tractors101PlusKw: h(
    'Eine hohe Konzentration leistungsstärkerer Traktoren kann auf anspruchsvollere Feldarbeiten hinweisen.',
    'Leistungsstärkere Baureihen und Flächenleistung im Kundengespräch prüfen.',
    SYNTHETIC
  ),

  precisionFarmingRate: h(
    'Eine hohe modellierte Nutzung von Präzisionslandwirtschaft kann auf Offenheit gegenüber digitalen Agrarlösungen hinweisen.',
    'Digitale Lösungen, Schulungen und Technologievorführungen anbieten.',
    SYNTHETIC
  ),

  gpsFarms: h(
    'Viele modellierte GPS-Anwender können eine Zielgruppe für weiterführende digitale Assistenzsysteme darstellen.',
    'Lenksysteme und digitale Nachrüstlösungen untersuchen.',
    SYNTHETIC
  ),

  roboticsFarms: h(
    'Eine hohe modellierte Robotiknutzung kann auf technologische Offenheit hinweisen.',
    'Interessenten für Automatisierungslösungen und Pilotprojekte prüfen.',
    SYNTHETIC
  ),

  variableRateFarms: h(
    'Viele modellierte Anwender variabler Ausbringung können Chancen für datenbasierte Agrarlösungen anzeigen.',
    'Teilflächenspezifische Anwendungen und digitale Beratung demonstrieren.',
    SYNTHETIC
  ),

  sharedMachineFarms: h(
    'Eine hohe gemeinschaftliche Maschinennutzung kann auf gemeinschaftliche Investitionsmodelle hinweisen.',
    'Maschinengemeinschaften und gemeinsame Finanzierungskonzepte untersuchen.',
    SYNTHETIC
  ),

  externalTractorFarms: h(
    'Eine hohe externe Traktornutzung kann auf Chancen bei Lohnunternehmen und Mietmodellen hinweisen.',
    'Lohnunternehmen und regionale Maschinenvermietung als Zielgruppen prüfen.',
    SYNTHETIC
  ),

  slopeDeg: h(
    'Steilere Regionen können besondere Anforderungen an Traktion, Stabilität und Fahrzeugabmessungen stellen.',
    'Geländeeignung und sichere Fahrzeugkonfigurationen individuell prüfen.',
    TERRAIN
  ),

  elevationM: h(
    'Höher gelegene Regionen können besondere Anforderungen an Mechanisierung und saisonale Einsatzplanung stellen.',
    'Regionale Vorführungen und Serviceangebote an die Einsatzbedingungen anpassen.',
    TERRAIN
  ),

  temperatureC: h(
    'Unterschiedliche Temperaturbedingungen können die regionale Anbau- und Einsatzstruktur beeinflussen.',
    'Vertriebsaktivitäten mit regionalen Anbau- und Arbeitsbedingungen abstimmen.',
    CLIMATE
  ),

  precipitationMm: h(
    'Regionale Niederschlagsunterschiede können verschiedene Anforderungen an Bodenbearbeitung und Traktion erzeugen.',
    'Bodenschonende Fahrzeugkonfigurationen und Bereifung prüfen.',
    CLIMATE
  ),

  sunshineHours: h(
    'Regionale Unterschiede der Sonnenscheindauer können mit unterschiedlichen Anbaubedingungen verbunden sein.',
    'Kulturstruktur und saisonale Maschinenanwendungen gemeinsam analysieren.',
    CLIMATE
  ),

  vegetationTemperatureC: h(
    'Die Temperatur während der Vegetationsperiode kann die zeitliche Planung landwirtschaftlicher Arbeiten beeinflussen.',
    'Produktvorführungen und Servicekampagnen saisonal ausrichten.',
    CLIMATE
  ),

  vegetationPrecipitationMm: h(
    'Niedrige Niederschlagsmittel während der Vegetationsperiode können auf mögliche Herausforderungen der Wasserversorgung hinweisen.',
    'Wassersparende Bewirtschaftung und Präzisionslandwirtschaft als Beratungsthemen prüfen.',
    CLIMATE
  ),

  vegetationSunshineHours: h(
    'Die Sonnenscheindauer während der Vegetationsperiode kann regionale Unterschiede in der Kulturproduktion begünstigen.',
    'Vertriebskampagnen mit Kulturstruktur und saisonalen Arbeitsfenstern abstimmen.',
    CLIMATE
  ),

  irrigableAreaHa: h(
    'Eine große bewässerbare Fläche kann auf spezialisierte oder intensivere Produktionsverfahren hinweisen.',
    'Spezialkulturen und digitale Bewirtschaftungslösungen untersuchen.',
    'Geschätzte bewässerbare Fläche, nicht tatsächlich bewässerte Fläche.'
  ),

  productPotential: h(
    'Eine hohe regionale Konzentration synthetischer Produktaffinitäten kann auf ein interessantes Zielgebiet für die Baureihe hinweisen.',
    'Regionale Produktkampagnen und Händleraktivitäten priorisieren.',
    'Relativer Index innerhalb einer Baureihe; absolute Betriebsanzahl beachten.'
  ),

  productFarmCount: h(
    'Viele synthetisch zugeordnete Betriebe können eine größere modellierte Zielgruppe für die Baureihe darstellen.',
    'Regionale Kampagnen nach Zielgruppengröße planen.',
    SYNTHETIC
  )
}

const CROP_HYPOTHESES: Record<string, BusinessHypothesis> = {

  orchard: h(
    'Hohe Obstbauflächen können auf Bedarf an spezialisierten Traktoren hinweisen.',
    'Spezialtraktoren vorführen und Reihenbreiten sowie Anbaugeräte prüfen.',
    CROP
  ),

  vineyard: h(
    'Eine hohe Weinbaukonzentration kann attraktive Zielgebiete für spezialisierte Traktoren anzeigen.',
    'Weinbaubetriebe ansprechen und Schmalspurkonfigurationen prüfen.',
    CROP
  ),

  berries: h(
    'Beerenanbau kann besondere Anforderungen an kompakte Maschinen und Reihenabstände stellen.',
    'Kompakte Spezialtraktoren und geeignete Anbaugeräte prüfen.',
    CROP
  ),

  vegetables: h(
    'Gemüsebauregionen können vielfältige Anforderungen an Maschinenabmessungen und Präzision aufweisen.',
    'Wendige Traktoren und kulturspezifische Ausstattungen untersuchen.',
    CROP
  ),

  maize: h(
    'Große Maisanbauflächen können auf Vertriebsmöglichkeiten für Ackerbautraktoren unterschiedlicher Leistungsklassen hinweisen.',
    'Maschinenbedarf für Aussaat, Bodenbearbeitung und Transport untersuchen.',
    CROP
  ),

  cereals: h(
    'Eine hohe Getreidekonzentration kann auf regelmäßige Bodenbearbeitungs-, Aussaat- und Transportarbeiten hinweisen.',
    'Ackerbautraktoren und passende Gerätekombinationen vorführen.',
    CROP
  ),

  potatoes: h(
    'Kartoffelanbau kann besondere Anforderungen an Reihenführung und bodenschonende Bearbeitung stellen.',
    'Bereifung, Spurführung und geeignete Maschinenkombinationen prüfen.',
    CROP
  ),

  beets: h(
    'Intensiver Rübenanbau kann ein interessantes Umfeld für spezialisierte Feldarbeiten darstellen.',
    'Traktorkonfigurationen für Bodenbearbeitung, Pflege und Transport prüfen.',
    CROP
  ),

  oilseed: h(
    'Eine hohe Ölsaatenkonzentration kann auf vielseitige Ackerbauanwendungen hinweisen.',
    'Universaltraktoren und präzise Feldbearbeitung demonstrieren.',
    CROP
  ),

  pulses: h(
    'Hülsenfruchtanbau kann auf vielfältige Fruchtfolgen und flexible Maschinenanforderungen hinweisen.',
    'Vielseitige Ackerbaumaschinen und flexible Gerätekombinationen prüfen.',
    CROP
  ),

  forage: h(
    'Große Futterbauflächen können auf einen Bedarf an Ernte- und Transporttechnik hinweisen.',
    'Produktvorführungen für Futterernte und Transport organisieren.',
    CROP
  ),

  grassland: h(
    'Eine hohe Grünlandkonzentration kann ein attraktives Umfeld für Grünland- und Universaltraktoren darstellen.',
    'Maschinen für Mäh-, Futter- und Hofarbeiten vorführen.',
    CROP
  ),

  alpine: h(
    'Alpine Nutzflächen können besondere Anforderungen an kompakte und geländeangepasste Maschinen stellen.',
    'Spezifische Einsatzbedingungen und sichere Hangtauglichkeit prüfen.',
    CROP
  ),

  energy_fiber: h(
    'Energie- und Faserpflanzen können zusätzliche Anforderungen an Feldbearbeitung und Transport erzeugen.',
    'Maschinenbedarf entlang der regionalen Produktionsverfahren untersuchen.',
    CROP
  ),

  specialty: h(
    'Sonderkulturen können spezialisierte Maschinenkonfigurationen erfordern.',
    'Individuelle Produktberatung und spezialisierte Vorführungen anbieten.',
    CROP
  ),

  protected: h(
    'Geschützter Anbau kann besondere Anforderungen an Fahrzeugabmessungen und Einsatzbedingungen stellen.',
    'Technische Eignung, Platzbedarf und Emissionsanforderungen prüfen.',
    CROP
  ),

  mixed: h(
    'Gemischte Anbaustrukturen können vielseitig einsetzbare Maschinen begünstigen.',
    'Universaltraktoren und flexible Gerätekombinationen untersuchen.',
    CROP
  ),

  fallow: h(
    'Brachen können auf eingeschränkte oder zeitweise ausgesetzte landwirtschaftliche Produktion hinweisen.',
    'Keine direkte Produktkampagne allein aus diesem Layer ableiten.',
    'Keine belastbare Aussage zum Traktorenbedarf.'
  ),

  landscape: h(
    'Landschaftselemente können die nutzbare Agrarstruktur beeinflussen.',
    'Als Kontextinformation verwenden, nicht als direkte Absatzchance.',
    'Keine direkte Zuordnung zu landwirtschaftlichem Maschinenbedarf.'
  ),

  other: h(
    'Nicht näher klassifizierte Flächen erlauben nur eingeschränkte Rückschlüsse auf Maschinenanwendungen.',
    'Weitere Informationen zur tatsächlichen Nutzung erheben.',
    'Keine ausreichend spezifische Produktzuordnung möglich.'
  )
}

export function getBusinessHypothesis(
  metric: string,
  crop = '',
  cropName = '',
  series = ''
): BusinessHypothesis {

  if (metric === 'cropCategory') {
    return CROP_HYPOTHESES[crop] ??
      METRIC_HYPOTHESES.cropCategory
  }

  if (metric === 'cropType' && cropName) {
    return h(
      'Eine hohe regionale Konzentration von ' +
      cropName +
      ' kann auf kulturspezifische Maschinenanwendungen hinweisen.',

      'Betriebe mit ' + cropName +
      ' als Zielgruppe untersuchen und passende ' +
      'Maschinenanforderungen ermitteln.',

      CROP
    )
  }

  if (
    (metric === 'productPotential' ||
      metric === 'productFarmCount') && series
  ) {
    const base = METRIC_HYPOTHESES[metric]

    return h(
      base.hypothesis + ' Ausgewählte Baureihe: John Deere ' +
      series + '.',

      'Regionale Produktvorführungen für John Deere ' +
      series +
      ' planen und die technische Eignung im Kundengespräch prüfen.',

      base.limitation +
      ' Keine tatsächlichen Kaufabsichten.'
    )
  }

  return METRIC_HYPOTHESES[metric] ?? h(
    'Regionale Unterschiede können Hinweise für die Marktanalyse liefern.',
    'Weitere Informationen zur Vertriebsentscheidung erheben.',
    'Keine direkte Absatzprognose.'
  )
}
