import {
  enablePopupScrolling
} from './popupScrolling'
import {
  addRegionalProductRecommendations
} from './regionalProductRecommendations'
import { fetchEnrichedGeoDetails } from './enrichedGeoLayer'

function format(value: unknown, unit = ''): string {
  if (value === null || value === undefined) {
    return 'Unbekannt'
  }

  if (typeof value === 'number') {
    return value.toLocaleString('de-DE', {
      maximumFractionDigits: 2
    }) + (unit ? ' ' + unit : '')
  }

  return String(value)
}

export function addRegionalDetailsButton(
  container: HTMLElement,
  h3Index: string
) {
  const button = document.createElement('button')

  button.type = 'button'
  button.textContent = 'Regionales Marktprofil anzeigen'
  button.style.cssText =
    'width:100%;margin-top:10px;padding:9px;' +
    'background:#166534;color:white;border:0;' +
    'border-radius:6px;cursor:pointer;font-weight:bold'

  const dialog = document.createElement('dialog')
  dialog.style.cssText =
    'position:fixed;inset:0 0 0 auto;margin:0;' +
    'width:min(440px,100vw);height:100dvh;' +
    'max-width:100vw;max-height:100dvh;' +
    'box-sizing:border-box;padding:20px;border:0;' +
    'background:white;color:#222;overflow:hidden;' +
    'box-shadow:-10px 0 35px rgba(0,0,0,.2)'

  const header = document.createElement('div')
  header.style.cssText =
    'display:flex;align-items:center;justify-content:space-between;' +
    'margin-bottom:16px'

  const title = document.createElement('h2')
  title.textContent = 'Regionales Marktprofil'
  title.style.cssText = 'font-size:20px;margin:0'

  const close = document.createElement('button')
  close.textContent = 'Schließen'
  close.style.cssText =
    'padding:8px;border:1px solid #ddd;border-radius:6px;cursor:pointer'

  close.onclick = () => dialog.close()

  header.append(title, close)

  const cellLabel = document.createElement('p')
  cellLabel.textContent = 'H3-Zelle: ' + h3Index
  cellLabel.style.cssText = 'font-size:11px;color:#666'

  const content = document.createElement('div')
  content.style.cssText =
    'height:calc(100% - 85px);overflow-y:auto;' +
    'overscroll-behavior:contain;padding-right:6px;' +
    'font-size:14px;text-align:left'

  dialog.style.flexDirection = 'column'

  header.style.flexShrink = '0'
  cellLabel.style.flexShrink = '0'

  content.style.height = 'auto'
  content.style.flex = '1 1 0'
  content.style.minHeight = '0'
  content.style.overflowY = 'auto'
  content.style.overflowX = 'hidden'
  content.style.overscrollBehavior = 'contain'
  content.style.touchAction = 'pan-y'
  content.style.position = 'relative'
  content.style.pointerEvents = 'auto'

  enablePopupScrolling(content)

  dialog.append(header, cellLabel, content)

  dialog.addEventListener('close', () => {
    dialog.remove()
  })

  container.append(button)

  let loaded = false

  button.onclick = async () => {
    if (!dialog.isConnected) document.body.append(dialog)
    if (!dialog.open) dialog.showModal()

    dialog.style.display = 'flex'

    if (loaded) return

    button.disabled = true
    button.textContent = 'Regionaldaten werden geladen ...'
    content.textContent = 'Regionaldaten werden geladen ...'

    try {
      const data = await fetchEnrichedGeoDetails(h3Index)
      content.replaceChildren()
      const r = data.regionalProfile
      const m = data.machineProfile
      const c = r.climate
      const f = r.farm_estimates

      let activeSection: HTMLElement = content

      function section(title: string, source: string) {
        const details = document.createElement('details')
        details.open = title === 'Regionalprofil'
        details.style.cssText =
          'margin-top:8px;padding:8px;border:1px solid #ddd;border-radius:6px'

        const heading = document.createElement('summary')
        heading.textContent = title
        heading.style.cssText =
          'cursor:pointer;font-weight:bold'

        const caption = document.createElement('small')
        caption.textContent = source
        caption.style.color = '#666'

        details.append(heading, caption)
        content.append(details)
        activeSection = details
      }

      function row(label: string, value: unknown, unit = '') {
        const p = document.createElement('p')
        p.style.margin = '5px 0'
        p.textContent = label + ': ' + format(value, unit)
        activeSection.append(p)
      }

      section('Regionalprofil', 'INVEKOS / GeDaBa / BEV')

      row('Bundesland', r.dominant_agricultural_state)
      row('Erfasste Agrarfläche', r.total_recorded_area_ha, 'ha')
      row('Geschätzte Hauptbetriebe', f?.estimated_farm_count)
      row('Geschätzte Bergbauernbetriebe', f?.estimated_mountain_farm_count)
      row('Geschätzte Rinderbetriebe', f?.estimated_cattle_farm_count)
      row('Geschätzter Rinderbestand', f?.estimated_cattle_livestock_units, 'GVE')
      row('Geschätzte bewässerbare Fläche', f?.estimated_irrigable_area_ha, 'ha')

      if (r.irrigable_area_exceeds_recorded_area) {
        row('Hinweis', 'Bewässerungswert eingeschränkt plausibel')
      }

      section('Kulturstruktur', 'INVEKOS 2024')

      if (r.crop_categories) {
        const crops = Object.values(r.crop_categories)
          .sort((a, b) => b.area_ha - a.area_ha)

        for (const crop of crops) {
          row(
            crop.name,
            format(crop.area_ha, 'ha') +
              ' (' + format(crop.area_share * 100, '%') + ')'
          )
        }
      } else {
        row('Kulturdaten', null)
      }

      section('Gelände', 'Digitales Geländemodell Österreich')
      row('Mittlere Höhe', r.elevation_m, 'm')
      row('Mittlere Hangneigung', r.slope_deg, '°')

      section('Klima', 'GeoSphere Austria 2015–2024')

      row('Jahresmitteltemperatur', c?.mean_annual_temperature_c, '°C')
      row('Jahresniederschlag', c?.mean_annual_precipitation_mm, 'mm')
      row('Sonnenstunden jährlich', c?.mean_annual_sunshine_hours, 'h')
      row('Vollständige Klimajahre', c?.valid_years)

      section(
        'Maschinenstruktur – synthetisch',
        'NVIDIA Data Designer / Python / Statistik Austria 2023'
      )

      if (m) {
        row('Modellierte Betriebe', m.synthetic_farm_count)
        row('Modellierte Traktoren', m.synthetic_tractor_count)
        row('Traktoren je Betrieb', m.tractors_per_farm)

        row('Bis 40 kW', m.tractors_up_to_40_kw)
        row('41–60 kW', m.tractors_41_60_kw)
        row('61–100 kW', m.tractors_61_100_kw)
        row('Ab 101 kW', m.tractors_101_plus_kw)

        row('Betriebe mit GPS', m.gps_farms)
        row('Präzisionslandwirtschaft',
            m.precision_farming_rate * 100, '%')

        row('Robotik', m.robotics_farms)
        row('Gemeinschaftliche Maschinen', m.shared_machine_farms)

        row('Datenhinweis',
            'Synthetische Schätzungen, keine realen Maschinenbestände')

      } else {
        row('Maschinenprofile', 'Nicht modelliert')
      }

      addRegionalProductRecommendations(
        content,
        h3Index,
        r.crop_categories ?? {},
        container.dataset.activeCropCategory ?? ''
      )

      loaded = true
      button.textContent = 'Regionales Marktprofil anzeigen'

    } catch {
      content.textContent = 'Regionaldaten konnten nicht geladen werden.'
      button.textContent = 'Erneut versuchen'
    } finally {
      button.disabled = false
    }
  }
}
