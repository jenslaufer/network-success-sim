// Interface strings in both languages; the long texts come from content/*.toml via the Rust core.
import katex from 'katex'
import { film_texts, laws, metric_ids, spread_texts, story, structure_kinds, structure_texts, texts } from './wasm/webcore.js'

export const N = 400
export const M = 2
export const LANGS = ['de', 'en']
export const MODEL_IDS = ['ba', 'er', 'fitness']
/** Licence of the English voice "Alba" (CC BY 4.0). */
export const VOICE_LICENCE = 'https://creativecommons.org/licenses/by/4.0/'
/** Inline link style, shared by the prerendered pages and HTML the app renders from them. */
export const LINK = 'ix underline decoration-hair underline-offset-4 hover:decoration-ink'
/** The operator's imprint and privacy policy (German law: one click from every page). */
export const LEGAL = { imprint: 'https://solytics.de/impressum/', privacy: 'https://solytics.de/datenschutz/' }
/** Open source: the repository (code MIT, content CC BY 4.0) and the licences of what web/ bundles (make web). */
export const SOURCE = { code: 'https://github.com/jenslaufer/network-success-sim', licences: '/third-party-licenses.txt' }

/** Volume 2 of the series, opened at its tour in the same language. */
export const volume2Href = (lang) => `https://scaling.solytics.de/${lang}/tour/1/`

export const UI = {
  de: {
    locale: 'de-DE',
    title: 'Warum wenige so viel bekommen',
    tour: 'Tour',
    explore: 'Erkunden',
    mode: 'Modus',
    langOther: 'EN',
    langSwitch: 'Switch to English',
    volume2: 'Band 2: Skalierung',
    rules: { ba: 'Reiche werden reicher', er: 'Reiner Zufall', fitness: 'Qualität + Timing' },
    science: {
      ba: 'Barabási–Albert-Modell: Wachstum und bevorzugte Anbindung.',
      er: 'Erdős–Rényi-Zufallsnetz: alle Punkte von Anfang an, zufällige Paare, so viele Verbindungen wie im Barabási–Albert-Netz.',
      fitness: 'Bianconi–Barabási-Fitnessmodell: Anbindung proportional zu Fitness (Qualität) mal Kontakten.',
    },
    rule: 'Regel',
    question: 'Frage',
    next: 'Weiter',
    back: 'Zurück',
    chapterOf: 'Kapitel {n} von {total}',
    again: 'Nochmal ansehen',
    againHint: 'Anderer Zufall, dieselbe Regel',
    play: 'Abspielen',
    pause: 'Pause',
    showChart: 'Diagramm zeigen',
    maths: 'Die Mathematik',
    more: 'Mehr dazu',
    forYou: 'Für dich',
    notShown: 'Aus dem Buch. Diese Simulation zeigt es nicht.',
    seenIn: 'Gesehen in Kapitel',
    lawLink: 'Gesetz {n} von Barabásis fünf',
    lawsLink: 'Barabásis fünf Gesetze',
    exploreOwn: 'Selbst erkunden',
    spreadLink: 'Sieh, wie sich eine Idee hier ausbreitet',
    exploreTitle: 'Erkunden: drei Regeln, sechs Fragen',
    exploreLead: 'Wähle eine Regel, nach der ein Netz wächst, und eine Frage: Wer bekommt die Verbindungen, wie nah ist jeder jedem, wer hält alles zusammen?',
    otherLang: 'English',
    imprint: 'Impressum',
    privacy: 'Datenschutz',
    sourceCode: 'Quellcode (MIT), Inhalte CC BY 4.0',
    thirdParty: 'Lizenzen Dritter',
    independent: 'Unabhängiges Projekt, nicht mit Albert-László Barabási verbunden oder von ihm geprüft.',
    reports: 'Ganze Reports (100.000 Punkte)',
    reportsHref: '/reports/ba_powerlaw.html',
    skip: 'Zum Text springen',
    inBook: 'Barabásis Wortlaut: „{t}“',
    compareCaption: 'Je ein Lauf, 400 Punkte. Die Reports messen 100.000.',
    now: 'jetzt',
    evenShare: '5 % = gleich verteilt',
    source: 'Quelle',
    dot: 'Punkt',
    dots: 'Punkte',
    links: 'Verbindungen',
    arrivedNo: 'kam als Nr.',
    biggest: 'größter',
    quality: 'Qualität',
    qualityScale: 'Qualität: wenig → viel',
    contacts: 'Kontakte',
    size: 'Größe = Kontakte',
    top5: 'oberste 5 %',
    hubMark: 'größter Hub',
    newest: 'neuester Punkt',
    newestLink: 'neueste Verbindung',
    measures: 'Was es misst',
    picture: 'So liest du es',
    report: 'Herleitung und große Läufe im Report',
    simulation: 'dieser Lauf',
    theory: 'Theorie',
    here: 'In diesem Netz',
    network: 'Netz mit {n} Punkten.',
    structures: 'Strukturen',
    spreading: 'Ausbreitung',
    film: 'Film',
    transcript: 'Transkript',
    voiceCredit: 'Stimmen: Deutsch „Thorsten“ (Thorsten Müller, CC0), Englisch „Alba“ (CSTR, University of Edinburgh, CC BY 4.0).',
    voiceLicence: 'Lizenz CC BY 4.0',
    oneRun: 'ein Lauf',
    runs: '{n} Läufe',
    average: 'Durchschnitt',
    measured: 'Gemessen',
    insight: 'Erkenntnis',
    sceneOf: 'Szene {n} von {total}',
    treeDistance: 'Mittlerer Abstand im Baum',
    seedFrom: 'Start bei',
    pickHint: 'Wo startet die Idee? Tippe auf einen Punkt oder wähle „Start bei“.',
    contact: 'Kontakt',
    top: 'oberste',
    mean: 'Schnitt im Netz',
    resetRuns: 'Läufe löschen',
    reachAxes: ['Runde', 'Erreicht (%)'],
    kind: 'Struktur',
    tableCaption: 'Je ein Netz mit 625 Punkten. Hervorgehoben: das Netz, das du gerade siehst.',
    how: 'So entsteht es',
    numbers: 'Was die Zahlen zeigen',
    where: 'Wo du es findest',
    degreeChart: 'Wie ungleich die Kontakte verteilt sind',
    degreeAxes: ['Kontakte k', 'Anteil mit ≥ k'],
    clusteringChart: 'Wie eng die Kontakte untereinander verbunden sind',
    clusteringAxes: ['Kontakte k', 'Clustering'],
    chartNote: 'Beide Achsen logarithmisch.',
    params: {
      links: { label: 'Verbindungen', help: 'Alle Verbindungen im Netz.' },
      mean_degree: { label: 'Kontakte im Schnitt', help: 'Verbindungen pro Punkt, gemittelt.' },
      max_degree: { label: 'Meiste Kontakte', help: 'Der Punkt mit den meisten Verbindungen.' },
      clustering: { label: 'Clustering', help: 'Wie oft sich zwei Kontakte eines Punkts auch kennen: 0 nie, 1 immer.' },
      distance: { label: 'Mittlerer Abstand', help: 'Schritte auf dem kürzesten Weg zwischen zwei Punkten, gemittelt.' },
      diameter: { label: 'Größter Abstand', help: 'So viele Schritte trennen die zwei am weitesten entfernten Punkte.' },
    },
  },
  en: {
    locale: 'en-US',
    title: 'Why so few get so much',
    tour: 'Tour',
    explore: 'Explore',
    mode: 'Mode',
    langOther: 'DE',
    langSwitch: 'Auf Deutsch umschalten',
    volume2: 'Volume 2: Scaling',
    rules: { ba: 'Rich get richer', er: 'Pure chance', fitness: 'Quality + timing' },
    science: {
      ba: 'Barabási–Albert model: growth and preferential attachment.',
      er: 'Erdős–Rényi random network: all dots from the start, random pairs, as many links as in the Barabási–Albert network.',
      fitness: 'Bianconi–Barabási fitness model: attachment proportional to fitness (quality) times contacts.',
    },
    rule: 'Rule',
    question: 'Question',
    next: 'Next',
    back: 'Back',
    chapterOf: 'Chapter {n} of {total}',
    again: 'Watch again',
    againHint: 'Different luck, same rule',
    play: 'Play',
    pause: 'Pause',
    showChart: 'Show the chart',
    maths: 'The maths',
    more: 'More',
    forYou: 'For you',
    notShown: 'From the book. This simulation does not show it.',
    seenIn: 'Seen in chapter',
    lawLink: "Law {n} of Barabási's five",
    lawsLink: "Barabási's five laws",
    exploreOwn: 'Explore on your own',
    spreadLink: 'See how an idea spreads here',
    exploreTitle: 'Explore: three rules, six questions',
    exploreLead: 'Pick a rule by which a network grows, and a question: who gets the links, how close is everyone to everyone, who holds it all together?',
    otherLang: 'Deutsch',
    imprint: 'Imprint',
    privacy: 'Privacy',
    sourceCode: 'Source code (MIT), content CC BY 4.0',
    thirdParty: 'Third-party licences',
    independent: 'Independent project, not affiliated with or reviewed by Albert-László Barabási.',
    reports: 'Full reports (100,000 dots)',
    reportsHref: '/reports/en/ba_powerlaw.html',
    skip: 'Skip to the text',
    inBook: "In Barabási's words: “{t}”",
    compareCaption: 'One run each, 400 dots. The reports measure 100,000.',
    now: 'now',
    evenShare: '5 % = equal share',
    source: 'Source',
    dot: 'Dot',
    dots: 'dots',
    links: 'links',
    arrivedNo: 'arrived no.',
    biggest: 'biggest',
    quality: 'quality',
    qualityScale: 'Quality: low → high',
    contacts: 'contacts',
    size: 'Size = contacts',
    top5: 'top 5 %',
    hubMark: 'biggest hub',
    newest: 'newest dot',
    newestLink: 'newest link',
    measures: 'What it measures',
    picture: 'How to read it',
    report: 'Derivation and large runs in the report',
    simulation: 'this run',
    theory: 'theory',
    here: 'In this network',
    network: 'Network with {n} dots.',
    structures: 'Structures',
    spreading: 'Spreading',
    film: 'Film',
    transcript: 'Transcript',
    voiceCredit: 'Voices: German “Thorsten” (Thorsten Müller, CC0), English “Alba” (CSTR, University of Edinburgh, CC BY 4.0).',
    voiceLicence: 'Licence CC BY 4.0',
    oneRun: 'one run',
    runs: '{n} runs',
    average: 'Average',
    measured: 'Measured',
    insight: 'Insight',
    sceneOf: 'Scene {n} of {total}',
    treeDistance: 'Mean distance in the tree',
    seedFrom: 'Start at',
    pickHint: 'Where does the idea start? Tap a dot or choose “Start at”.',
    contact: 'contact',
    top: 'top',
    mean: 'network mean',
    resetRuns: 'Clear runs',
    reachAxes: ['round', 'reached (%)'],
    kind: 'Structure',
    tableCaption: 'One network of 625 dots each. Highlighted: the network you are looking at.',
    how: 'How it is built',
    numbers: 'What the numbers show',
    where: 'Where you find it',
    degreeChart: 'How unevenly the contacts are spread',
    degreeAxes: ['contacts k', 'share with ≥ k'],
    clusteringChart: 'How tightly the contacts are linked to each other',
    clusteringAxes: ['contacts k', 'clustering'],
    chartNote: 'Both axes logarithmic.',
    params: {
      links: { label: 'Links', help: 'All links in the network.' },
      mean_degree: { label: 'Average contacts', help: 'Links per dot, averaged.' },
      max_degree: { label: 'Most contacts', help: 'The dot with the most links.' },
      clustering: { label: 'Clustering', help: 'How often two contacts of a dot also know each other: 0 never, 1 always.' },
      distance: { label: 'Average distance', help: 'Steps on the shortest path between two dots, averaged.' },
      diameter: { label: 'Largest distance', help: 'This many steps separate the two dots furthest apart.' },
    },
  },
}

/** Texts per language; call after the wasm module is initialised. */
export const loadTexts = () =>
  Object.fromEntries(
    LANGS.map((l) => [l, { metrics: JSON.parse(texts(l)), laws: JSON.parse(laws(l)), story: JSON.parse(story(l)), structures: JSON.parse(structure_texts(l)), spread: JSON.parse(spread_texts(l)), film: JSON.parse(film_texts(l)) }]),
  )
export const loadMetrics = () => JSON.parse(metric_ids())
export const loadKinds = () => JSON.parse(structure_kinds())

/** Replace each {name} by its live value; TeX between dollars keeps its braces. "27 %" stays on one line. */
export const fill = (template, facts) =>
  template
    .split('$')
    .map((part, i) => (i % 2 ? part : part.replace(/\{(\w+)\}/g, (all, k) => facts[k] ?? all).replace(/ %/g, '\u00a0%')))
    .join('$')

/** Links in the texts are relative to the site root (reports/…); pages live in subdirectories. */
export const siteHref = (p) => (/^(\/|[a-z]+:)/.test(p) ? p : `/${p}`)

/** Paragraphs are separated by blank lines; single line breaks stay (formulas). */
export const paragraphs = (text) => text.trim().split(/\n\s*\n/)

export const escape = (s) =>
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
