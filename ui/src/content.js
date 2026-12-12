// Interface strings in both languages; the long texts come from content/*.toml via the Rust core.
import katex from 'katex'
import { laws, metric_ids, texts } from './wasm/webcore.js'

export const N = 400
export const M = 2
export const LANGS = ['de', 'en']
export const MODEL_IDS = ['ba', 'er', 'fitness']
export const LEVEL_IDS = ['everyday', 'understand', 'maths']

export const UI = {
  de: {
    locale: 'de-DE',
    title: 'Wie Netzwerke wachsen',
    models: {
      ba: { label: 'Barabási–Albert', rule: 'Jeder Neue verbindet sich bevorzugt mit gut Vernetzten.' },
      er: {
        label: 'Zufallsnetz',
        rule: 'Alle Knoten sind von Anfang an da. Zufällige Paare werden verbunden, bis es so viele Kanten gibt wie im BA-Netz.',
      },
      fitness: { label: 'Fitness', rule: 'Jeder Neue verbindet sich bevorzugt mit gut Vernetzten, die zugleich fit sind.' },
    },
    pause: 'Pause',
    resume: 'Weiter',
    done: 'Fertig',
    fresh: 'Neues Netz',
    speed: 'Tempo',
    nodes: 'Knoten',
    edges: 'Kanten',
    shadeFitness: 'Fitness: wenig → viel',
    shadeDegree: 'Kontakte: wenige → viele',
    size: 'Größe = Kontakte',
    views: { metrics: 'Kennzahlen', laws: 'Fünf Gesetze' },
    levels: { everyday: 'Alltag', understand: 'Verstehen', maths: 'Mathematik' },
    measures: 'Misst',
    picture: 'Bild',
    report: 'Herleitung und große Läufe im Report →',
    simulation: 'Simulation',
    theory: 'Theorie',
    lawsIntro:
      'Albert-László Barabási fasst in „The Formula“ (2018) fünf Gesetze des Erfolgs zusammen. Die ersten drei zeigt das wachsende Netz direkt; wechsle oben das Modell und sieh, wie sich die Zahlen ändern.',
    here: 'Hier im Modell',
    pending: 'Nicht in diesem Netzmodell: Dafür braucht es Teams und Karrieren, ein eigenes Modell. Es ist als nächster Schritt geplant.',
    node: 'Knoten',
    arrived: 'kam in Schritt',
    contacts: 'Kontakte',
    fitness: 'Fitness',
  },
  en: {
    locale: 'en-US',
    title: 'How networks grow',
    models: {
      ba: { label: 'Barabási–Albert', rule: 'Each newcomer prefers to link to well-connected nodes.' },
      er: {
        label: 'Random network',
        rule: 'All nodes exist from the start. Random pairs get linked until there are as many edges as in the BA network.',
      },
      fitness: { label: 'Fitness', rule: 'Each newcomer prefers to link to nodes that are well connected and fit.' },
    },
    pause: 'Pause',
    resume: 'Resume',
    done: 'Done',
    fresh: 'New network',
    speed: 'Speed',
    nodes: 'nodes',
    edges: 'edges',
    shadeFitness: 'Fitness: low → high',
    shadeDegree: 'Contacts: few → many',
    size: 'Size = contacts',
    views: { metrics: 'Measures', laws: 'Five laws' },
    levels: { everyday: 'Everyday', understand: 'Understand', maths: 'Maths' },
    measures: 'Measures',
    picture: 'Chart',
    report: 'Derivation and large runs in the report (German) →',
    simulation: 'Simulation',
    theory: 'Theory',
    lawsIntro:
      'In "The Formula" (2018), Albert-László Barabási sums up five laws of success. The growing network shows the first three directly; switch the model above and watch the numbers change.',
    here: 'In this model',
    pending: 'Not in this network model: it needs teams and careers, a model of its own. It is planned as the next step.',
    node: 'Node',
    arrived: 'arrived in step',
    contacts: 'contacts',
    fitness: 'Fitness',
  },
}

/** Texts per language; call after the wasm module is initialised. */
export const loadTexts = () =>
  Object.fromEntries(LANGS.map((l) => [l, { metrics: JSON.parse(texts(l)), laws: JSON.parse(laws(l)) }]))
export const loadMetrics = () => JSON.parse(metric_ids())

/** Replace each {name} by its live value; TeX between dollars keeps its braces. */
export const fill = (template, facts) =>
  template
    .split('$')
    .map((part, i) => (i % 2 ? part : part.replace(/\{(\w+)\}/g, (all, k) => facts[k] ?? all)))
    .join('$')

/** Paragraphs are separated by blank lines; single line breaks stay (formulas). */
export const paragraphs = (text) => text.trim().split(/\n\s*\n/)

const escape = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

/** One line as HTML: prose escaped, $…$ typeset; a line that is only $…$ is a display formula. */
export function richLine(line) {
  const display = /^\$[^$]+\$$/.test(line.trim())
  return line
    .split('$')
    .map((part, i) => (i % 2 ? katex.renderToString(part, { displayMode: display, throwOnError: false }) : escape(part)))
    .join('')
}

/** A paragraph as HTML, one block per line. */
export const rich = (paragraph) =>
  paragraph
    .split('\n')
    .map((line) => `<span class="block">${richLine(line)}</span>`)
    .join('')

export const format = (locale, x, digits = 2) =>
  x.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits })
