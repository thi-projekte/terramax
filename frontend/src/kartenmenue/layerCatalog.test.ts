import { describe, expect, it } from 'vitest'
import { CATEGORY_STYLE } from '../locationLayer'
import { COVERAGE_COLORS } from '../coverageStyle'
import { TERRITORY_LEGEND_COLORS } from '../territoryLayers'
import { MARKET_GRID_COLORS } from '../marketGridStyle'
import { GROUP_IDS, GROUP_LABELS, LAYER_CATALOG, LAYER_KEYS, layerDef, layersOfGroup } from './layerCatalog'

describe('LAYER_CATALOG', () => {
  it.each(LAYER_CATALOG.map((def) => [def.key, def]))('%s ist vollständig beschrieben', (_key, def) => {
    expect(GROUP_IDS).toContain(def.group)
    expect(def.label.length).toBeGreaterThan(0)
    expect(def.description.length).toBeGreaterThan(20)
    expect(def.source.length).toBeGreaterThan(0)
    expect(def.legend.length).toBeGreaterThan(0)
    expect(def.layerIds.length).toBeGreaterThan(0)
    for (const entry of def.legend) {
      expect(entry.color).toMatch(/^#[0-9a-f]{6}$/i)
      expect(['circle', 'square', 'line', 'multi', 'text']).toContain(entry.shape)
      expect(entry.label.length).toBeGreaterThan(0)
      if (entry.shape === 'multi') {
        expect(entry.colors?.length).toBeGreaterThan(1)
        for (const color of entry.colors ?? []) expect(color).toMatch(/^#[0-9a-f]{6}$/i)
      }
    }
  })

  it('hat eindeutige Keys, und jeder Key steht im Katalog', () => {
    const keys = LAYER_CATALOG.map((def) => def.key)
    expect(new Set(keys).size).toBe(keys.length)
    expect([...keys].sort()).toEqual([...LAYER_KEYS].sort())
  })

  it('belegt jede Gruppe und benennt sie', () => {
    for (const group of GROUP_IDS) {
      expect(layersOfGroup(group).length).toBeGreaterThan(0)
      expect(GROUP_LABELS[group].length).toBeGreaterThan(0)
    }
  })

  it('übernimmt Farben und Namen der Händlerstandorte', () => {
    const competitor = layerDef('competitor')
    expect(competitor.label).toBe(CATEGORY_STYLE.competitor.label)
    expect(competitor.legend[0].color).toBe(CATEGORY_STYLE.competitor.color)
    expect(competitor.locationCategory).toBe('competitor')
    expect(layerDef('johnDeere').layerIds).toContain('ticket19-sites-points')
  })

  it('trennt Fahrzeitzonen und Versorgungslücken', () => {
    expect(layerDef('isochrones').layerIds).toEqual(['ticket19-isochrones', 'ticket19-borders'])
    expect(layerDef('isochrones').defaultVisible).toBe(false)
    const gaps = layerDef('coverageGaps')
    expect(gaps.layerIds).toEqual(['ticket19-gap-fill'])
    expect(gaps.group).toBe('erreichbarkeit')
    expect(gaps.defaultVisible).toBe(true)
    expect(gaps.legend[0].color).toBe(COVERAGE_COLORS.gap)
    expect(gaps.description).toContain('Mittelpunkt')
  })

  it('Vertriebsgebiete: Farbe je Verkäufer, beschriftet mit dem Verkäufer', () => {
    const territories = layerDef('territories')
    expect(territories.legend.map((entry) => entry.shape)).toEqual(['multi', 'line', 'text'])
    expect(territories.legend[0].colors).toEqual(TERRITORY_LEGEND_COLORS)
    expect(territories.legend.map((entry) => entry.label)).toContain('Beschriftung: zuständiger Verkäufer')
    expect(territories.description).toContain('kein Kunde')
  })

  it('kennzeichnet Beispieldaten', () => {
    expect(layerDef('customers').sampleData).toBe(true)
    expect(layerDef('johnDeere').sampleData).toBe(true)
    expect(layerDef('leads').sampleData).toBeFalsy()
  })

  it('erklärt die Marktlücken fachlich', () => {
    expect(layerDef('whiteSpots').description).toContain('Potenzial-Score ab 60')
  })

  it('Marktraster: H3-Sechsecke unter Analyse & Potenzial, im Standard an, Legende mit den Rasterfarben', () => {
    const grid = layerDef('marketGrid')
    expect(grid.label).toBe('Marktraster')
    expect(grid.group).toBe('potenzial')
    expect(grid.layerIds).toEqual(['h3-fill', 'h3-lines'])
    expect(grid.defaultVisible).toBe(true)
    expect(grid.description).toContain('H3-Rasterzellen eingefärbt nach Agrarfläche')
    expect(grid.description).toContain('Kennzahl')
    expect(grid.legend.map((entry) => entry.shape)).toEqual(['multi', 'square', 'line'])
    expect(grid.legend[0].colors).toEqual(MARKET_GRID_COLORS.scale)
    expect(grid.legend[1].color).toBe(MARKET_GRID_COLORS.unknown)
    expect(grid.legend[2].color).toBe(MARKET_GRID_COLORS.line)
  })

  it('wirft bei unbekanntem Key', () => {
    expect(() => layerDef('gibtsnicht' as never)).toThrow('Unbekannte Kartenebene')
  })
})
