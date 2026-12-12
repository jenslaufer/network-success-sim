// Texts and the network rules; the texts come from content/explain.toml via the Rust core.
import { texts, metric_ids } from './wasm/webcore.js'

export const N = 400
export const M = 2

export const MODELS = [
  { id: 'ba', label: 'Barabási–Albert', rule: 'Jeder Neue verbindet sich bevorzugt mit gut Vernetzten.' },
  {
    id: 'er',
    label: 'Zufallsnetz',
    rule: 'Alle Knoten sind von Anfang an da. Zufällige Paare werden verbunden, bis es so viele Kanten gibt wie im BA-Netz.',
  },
  { id: 'fitness', label: 'Fitness', rule: 'Jeder Neue verbindet sich bevorzugt mit gut Vernetzten, die zugleich fit sind.' },
]

export const LEVELS = [
  { id: 'everyday', label: 'Alltag' },
  { id: 'understand', label: 'Verstehen' },
  { id: 'maths', label: 'Mathematik' },
]

export const loadTexts = () => JSON.parse(texts())
export const loadMetrics = () => JSON.parse(metric_ids())

/** Replace each {name} by its live value. */
export const fill = (template, facts) => template.replace(/\{(\w+)\}/g, (all, k) => facts[k] ?? all)

/** Paragraphs are separated by blank lines; single line breaks stay (formulas). */
export const paragraphs = (text) => text.trim().split(/\n\s*\n/)

export const de = (x, digits = 2) => x.toFixed(digits).replace('.', ',')
