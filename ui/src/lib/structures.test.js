import { expect, test } from 'vitest'
import { ROWS, tableRows } from './structures.js'

const ui = { locale: 'de-DE', params: Object.fromEntries(ROWS.map((r) => [r, { label: `L ${r}`, help: `H ${r}` }])) }
const facts = {
  random: { nodes: 625, links: 1875, mean_degree: 6, max_degree: 14, clustering: 0.00694, distance: 3.798, diameter: 7 },
  hierarchical: { nodes: 625, links: 2226, mean_degree: 7.1232, max_degree: 340, clustering: 0.815, distance: 3.36, diameter: 8 },
}

test('one row per parameter, one value per kind, in the order given, formatted for the language', () => {
  const rows = tableRows(ui, facts, ['random', 'hierarchical'])
  expect(rows.map((r) => r.id)).toEqual(ROWS)
  const by = Object.fromEntries(rows.map((r) => [r.id, r]))
  expect(by.links.values).toEqual(['1.875', '2.226'])
  expect(by.mean_degree.values).toEqual(['6,0', '7,1'])
  expect(by.clustering.values).toEqual(['0,01', '0,82'])
  expect(by.distance.values).toEqual(['3,8', '3,4'])
  expect(by.max_degree.label).toBe('L max_degree')
  expect(by.max_degree.help).toBe('H max_degree')
})

test('English uses points and commas the English way', () => {
  const rows = tableRows({ ...ui, locale: 'en-US' }, facts, ['hierarchical'])
  expect(rows.find((r) => r.id === 'links').values).toEqual(['2,226'])
  expect(rows.find((r) => r.id === 'clustering').values).toEqual(['0.82'])
})
