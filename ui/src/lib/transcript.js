// The film's transcript as HTML: the prerendered film page and the live app show the same markup. Pure.
import { LINK, escape as e } from '../content.js'

const link = (href, text) => `<a href="${e(href)}" class="${LINK}">${text}</a>`
const reality = (r) => `<li>${r.figure ? `<span class="tnum font-semibold">${e(r.figure)}</span> ` : ''}${e(r.label)} – ${link(`https://doi.org/${r.doi}`, e(r.source))}</li>`
const scene = (s) => `<section id="scene-${e(s.id)}" class="mt-8 border-t border-ink pt-4">
<h3 class="text-lead font-semibold leading-snug tracking-tight">${e(s.title)}</h3>
${s.narration.map((x) => `<p class="mt-3 text-body">${e(x)}</p>`).join('\n')}
<p class="mt-3 text-body font-semibold">${e(s.insight)}</p>
${s.reality.length ? `<ul class="mt-3 flex flex-col gap-1 text-note text-ink2">${s.reality.map(reality).join('')}</ul>` : ''}
</section>`

/** Heading, then every scene: title, narration, insight, and its studies linked by DOI. `f`: film_texts, `ui`: UI[lang]. */
export const filmTranscript = (f, ui) => `<h2 class="caps mt-8 border-t border-ink pt-4 text-note font-semibold">${e(ui.transcript)}</h2>
${f.scenes.map(scene).join('\n')}`
