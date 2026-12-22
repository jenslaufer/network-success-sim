import { expect, test } from 'vitest'
import { cargoEntries, npmNames, noticeText } from './licenses.js'

// Only third-party crates in the wasm build's resolve graph: no path crates (ours), no unresolved ones.
test('cargoEntries keeps resolved registry crates, sorted, and drops our own', () => {
  const meta = {
    packages: [
      { id: 'b', name: 'serde', version: '1.0.0', license: 'MIT OR Apache-2.0', source: 'registry+x', manifest_path: '/cargo/registry/src/i/serde-1.0.0/Cargo.toml' },
      { id: 'a', name: 'anyhow', version: '1.2.0', license: 'MIT', source: 'registry+x', manifest_path: '/cargo/registry/src/i/anyhow-1.2.0/Cargo.toml' },
      { id: 'w', name: 'webcore', version: '0.1.0', license: null, source: null, manifest_path: '/app/webcore/Cargo.toml' },
      { id: 'z', name: 'unused', version: '9.0.0', license: 'MIT', source: 'registry+x', manifest_path: '/x/unused-9.0.0/Cargo.toml' },
    ],
    resolve: { nodes: [{ id: 'a' }, { id: 'b' }, { id: 'w' }] },
  }
  expect(cargoEntries(meta)).toEqual([
    { name: 'anyhow', version: '1.2.0', license: 'MIT', dir: 'anyhow-1.2.0' },
    { name: 'serde', version: '1.0.0', license: 'MIT OR Apache-2.0', dir: 'serde-1.0.0' },
  ])
})

// The npm packages that end up in web/: production dependencies, transitively, plus extras (MathJax is copied).
test('npmNames walks production dependencies transitively, once each', () => {
  const pkgs = { root: { dependencies: { vue: '^3', d3: '^1' } }, vue: { dependencies: { shared: '1' } }, d3: { dependencies: { shared: '1' } }, shared: {}, mathjax: {} }
  expect(npmNames((n) => pkgs[n], ['vue', 'd3', 'mathjax'])).toEqual(['d3', 'mathjax', 'shared', 'vue'])
})

// Every component with its licence; a text that repeats is printed once and referred to after.
test('noticeText prints each licence text once and refers back to it', () => {
  const out = noticeText([
    { name: 'a', version: '1', license: 'MIT', texts: ['MIT text'] },
    { name: 'b', version: '2', license: 'MIT', texts: ['MIT text'] },
    { name: 'c', version: '3', license: 'Zlib', texts: [] },
  ])
  expect(out.match(/MIT text/g)).toHaveLength(1)
  expect(out).toContain('b 2 (MIT)\nSame licence text as a 1.')
  expect(out).toContain('c 3 (Zlib)\nNo licence file shipped; licensed under Zlib (standard texts: https://spdx.org/licenses/).')
})
