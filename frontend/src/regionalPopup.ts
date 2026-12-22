import {
  enablePopupScrolling
} from './popupScrolling'
import {
  addRegionalProductRecommendations
} from './regionalProductRecommendations'
import { fetchEnrichedGeoDetails } from './enrichedGeoLayer'
import { renderRegionalProfile, type ProfilKontext } from './regionalProfileView'

/**
 * Button „Regionales Marktprofil anzeigen“ im Zell-Popup der Karte. Öffnet das Profil (#187) als Panel rechts.
 * kontext: was das Popup schon über die Zelle weiß (Marktabdeckung, nächster Händler, Kunde), damit das Profil
 * dieselben Werte zeigt wie die Karte.
 */
export function addRegionalDetailsButton(
  container: HTMLElement,
  h3Index: string,
  kontext: ProfilKontext = {}
) {
  const button = document.createElement('button')

  button.type = 'button'
  button.className = 'btn primary'
  button.textContent = 'Regionales Marktprofil anzeigen'
  button.style.cssText = 'width:100%;margin-top:10px;justify-content:center'

  const dialog = document.createElement('dialog')
  dialog.className = 'mp-drawer'
  dialog.setAttribute('aria-label', 'Regionales Marktprofil')

  const header = document.createElement('header')
  header.className = 'drawer-h'

  const heading = document.createElement('div')
  const kind = document.createElement('div')
  kind.className = 'kind'
  kind.textContent = 'Region'
  const title = document.createElement('h2')
  title.textContent = 'Regionales Marktprofil'
  const cellLabel = document.createElement('div')
  cellLabel.className = 'sub'
  cellLabel.textContent = 'H3-Zelle ' + h3Index
  heading.append(kind, title, cellLabel)

  const close = document.createElement('button')
  close.type = 'button'
  close.className = 'btn ghost sm'
  close.textContent = '✕'
  close.setAttribute('aria-label', 'Schließen')
  close.onclick = () => dialog.close()

  // #184: Regionales Marktprofil als Vollbild-Dashboard
  const fullscreen = document.createElement('button')
  fullscreen.type = 'button'
  fullscreen.className = 'btn ghost sm mp-fullscreen-toggle'

  function setFullscreen(active: boolean) {
    dialog.classList.toggle('mp-fullscreen', active)

    const label = active
      ? 'Seitenansicht wiederherstellen'
      : 'Dashboard im Vollbild anzeigen'

    fullscreen.setAttribute('aria-label', label)
    fullscreen.setAttribute('aria-pressed', String(active))
    fullscreen.title = label
    fullscreen.textContent = active ? '↙ Seitenansicht' : '⛶ Vollbild'
  }

  fullscreen.onclick = () => {
    setFullscreen(!dialog.classList.contains('mp-fullscreen'))
  }

  setFullscreen(false)

  // Escape verlässt zuerst das Dashboard-Vollbild.
  dialog.addEventListener('cancel', event => {
    if (dialog.classList.contains('mp-fullscreen')) {
      event.preventDefault()
      setFullscreen(false)
    }
  })

  dialog.addEventListener('close', () => setFullscreen(false))

  const actions = document.createElement('div')
  actions.className = 'mp-header-actions'
  actions.append(fullscreen, close)

  header.append(heading, actions)

  const content = document.createElement('div')
  content.className = 'mp-body'

  enablePopupScrolling(content)

  // #184: Dashboard mit den Pfeiltasten scrollen
  dialog.addEventListener('keydown', event => {
    if (!dialog.classList.contains('mp-fullscreen')) return

    const target = event.target
    if (
      target instanceof HTMLElement &&
      target.closest('input, select, textarea, [contenteditable="true"]')
    ) return

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        content.scrollBy({ top: 100 })
        break
      case 'ArrowUp':
        event.preventDefault()
        content.scrollBy({ top: -100 })
        break
      case 'PageDown':
        event.preventDefault()
        content.scrollBy({ top: content.clientHeight * 0.9 })
        break
      case 'PageUp':
        event.preventDefault()
        content.scrollBy({ top: -content.clientHeight * 0.9 })
        break
      case 'Home':
        event.preventDefault()
        content.scrollTo({ top: 0 })
        break
      case 'End':
        event.preventDefault()
        content.scrollTo({ top: content.scrollHeight })
        break
    }
  })

  dialog.append(header, content)

  // Klick auf den abgedunkelten Hintergrund schließt das Panel
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close()
  })

  dialog.addEventListener('close', () => {
    dialog.remove()
  })

  container.append(button)

  let loaded = false
  let disposed = false

  button.onclick = async () => {
    if (!dialog.isConnected) document.body.append(dialog)
    if (!dialog.open) dialog.showModal()

    if (loaded) return

    button.disabled = true
    button.textContent = 'Regionaldaten werden geladen …'
    content.replaceChildren()
    const laden = document.createElement('p')
    laden.className = 'empty'
    laden.textContent = 'Regionaldaten werden geladen …'
    content.append(laden)

    try {
      const data = await fetchEnrichedGeoDetails(h3Index)
      if (disposed) return
      content.replaceChildren()

      const { schritte, quellen } = renderRegionalProfile(content, data, h3Index, kontext, () => dialog.close())

      addRegionalProductRecommendations(
        content,
        h3Index,
        data.regionalProfile.crop_categories ?? {},
        container.dataset.activeCropCategory ?? ''
      )

      if (schritte) content.append(schritte)
      content.append(quellen)

      loaded = true
      button.textContent = 'Regionales Marktprofil anzeigen'

    } catch {
      laden.textContent = 'Regionaldaten konnten nicht geladen werden.'
      content.replaceChildren(laden)
      button.textContent = 'Erneut versuchen'
    } finally {
      button.disabled = false
    }
  }
  return () => {
    disposed = true
    if (dialog.open) dialog.close()
    dialog.remove()
    button.remove()
  }
}
