<script setup>
// The film: a 1920×1080 stage scaled to fit its box, scene title, the caption band (the current narration entry, then the
// insight), and a control bar that shows on pointer move and hides after 2 s. On small stages (phones) title and caption move
// below the stage in page type. `record` (?record=1): no controls, starts muted without a click, `data-film-done="1"` at the end,
// the timeline on `window.__filmTimeline`, the clock start (performance.now()) on `window.__filmStart`.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { fill, siteHref } from '../content.js'
import { captionAt, useFilm } from '../composables/useFilm.js'
import { keyAction } from '../lib/film.js'
import FilmScene from './FilmScene.vue'

const W = 1920
const H = 1080
const SHOW_MS = 2000

const props = defineProps({ lang: String, ui: Object, texts: Object, durations: Object, record: Boolean })
const f = computed(() => props.texts.film)
const scenes = props.texts.film.scenes

const film = useFilm({ scenes, durations: props.durations, src: (id) => `/film/audio/${props.lang}/${id}.mp3` })
const { tl, t, index, offset, started, playing, muted, done } = film
const scene = computed(() => scenes[index.value])
const duration = computed(() => tl[index.value].end - tl[index.value].start)
const caption = computed(() => captionAt(scene.value, duration.value, offset.value))
const insight = computed(() => caption.value === scene.value.narration.length)
const line = computed(() => (insight.value ? scene.value.insight : scene.value.narration[caption.value]))
const textOnly = computed(() => !scene.value.panels && !scene.value.model && !scene.value.luck && !scene.value.reality.length)
const sceneOf = computed(() => fill(props.ui.sceneOf, { n: index.value + 1, total: scenes.length }))

// stage scale; below half size the type would be too small, so title and caption go below the stage
const box = ref(null)
const scale = ref(1)
const small = computed(() => scale.value < 0.5)
let resize
const measure = () => (scale.value = Math.min(box.value.clientWidth / W, box.value.clientHeight / H))

// controls: shown while paused, else for 2 s after the pointer moves
const active = ref(false)
let hide
function wake() {
  active.value = true
  clearTimeout(hide)
  hide = setTimeout(() => (active.value = false), SHOW_MS)
}
const controls = computed(() => !props.record && started.value && (active.value || !playing.value))

// keys: only while focus is in the player or the stage is at least half in view (lib/film.js keyAction)
const visible = ref(true)
let seen
function onKey(e) {
  const act = keyAction(e, { inside: box.value.contains(e.target), visible: visible.value, started: started.value })
  if (!act) return
  e.preventDefault()
  ;({ start: () => film.start(), toggle: film.toggle, back: film.back, skip: film.skip, mute: film.toggleMute })[act]()
  wake()
}

onMounted(() => {
  resize = new ResizeObserver(measure)
  resize.observe(box.value)
  measure()
  seen = new IntersectionObserver(([e]) => (visible.value = e.intersectionRatio >= 0.5), { threshold: [0, 0.5, 1] })
  seen.observe(box.value)
  addEventListener('keydown', onKey)
  if (props.record) {
    window.__filmTimeline = tl
    film.start({ muted: true })
  }
})
onBeforeUnmount(() => {
  resize?.disconnect()
  seen?.disconnect()
  clearTimeout(hide)
  removeEventListener('keydown', onKey)
})

const progress = computed(() => t.value / film.total)
const btn = 'ix inline-flex h-12 min-w-12 items-center justify-center px-3 text-ui font-semibold hover:bg-press focus-visible:outline-paper'
</script>

<template>
  <div>
    <div ref="box" class="relative w-full overflow-hidden bg-surface" :class="record ? 'h-dvh' : 'h-[min(calc(100dvh_-_3.5rem),56.25vw)] min-h-56'" @pointermove="wake" @pointerdown="wake">
      <div
        class="absolute left-1/2 top-1/2 flex flex-col bg-paper px-24 pb-0 pt-16 text-ink"
        :style="{ width: `${W}px`, height: `${H}px`, transform: `translate(-50%, -50%) scale(${scale})` }"
        :data-film-done="done ? '1' : null"
        data-film-stage
      >
        <template v-if="!done">
          <header v-if="!small" class="shrink-0">
            <p class="caps tnum text-[22px] font-semibold text-muted">{{ sceneOf }}</p>
            <h2 class="mt-2 text-[64px] font-semibold leading-[1.1] tracking-head">{{ scene.title }}</h2>
          </header>
          <div class="mt-10 min-h-0 flex-1 pb-10">
            <FilmScene :key="`${lang}-${index}`" :scene="scene" :offset="offset" :duration="duration" :caption="caption" :ui="ui" :texts="texts" />
          </div>
          <footer v-if="!small && !textOnly" class="-mx-24 flex h-[230px] shrink-0 items-start border-t-2 border-ink px-24 pt-8" aria-live="off">
            <p v-if="insight" class="max-w-[1500px] text-[46px] font-semibold leading-[1.25]"><span class="caps mr-5 align-[0.3em] text-[20px] text-accent">{{ ui.insight }}</span>{{ line }}</p>
            <p v-else class="max-w-[1500px] text-[44px] font-medium leading-[1.3]">{{ line }}</p>
          </footer>
          <footer v-else-if="!small && insight" class="-mx-24 flex h-[230px] shrink-0 items-start border-t-2 border-ink px-24 pt-8">
            <p class="max-w-[1500px] text-[46px] font-semibold leading-[1.25]"><span class="caps mr-5 align-[0.3em] text-[20px] text-accent">{{ ui.insight }}</span>{{ line }}</p>
          </footer>
        </template>
        <!-- end card -->
        <div v-else class="flex flex-1 flex-col justify-center pb-16">
          <h2 class="text-[96px] font-semibold leading-none tracking-hero">{{ f.title }}</h2>
          <ul class="mt-16 flex flex-col border-b border-hair text-[36px] font-medium">
            <li v-for="l in f.closing_links" :key="l.href" class="border-t border-hair py-5">
              <a :href="siteHref(l.href)" class="underline decoration-hair decoration-2 underline-offset-8">{{ l.label }}</a>
            </li>
          </ul>
          <p class="mt-12 max-w-[1400px] text-[24px] leading-normal text-muted">{{ ui.voiceCredit }}</p>
        </div>
      </div>

      <!-- start screen, in page type -->
      <div v-if="!started && !record" class="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-paper/85 px-6 text-center">
        <p class="max-w-prose text-h3 font-semibold tracking-head lg:text-h2">{{ f.title }}</p>
        <button class="ix h-12 bg-ink px-6 text-btn font-semibold text-paper hover:bg-press" @click="film.start()">{{ f.play }}</button>
      </div>

      <!-- control bar, in page type -->
      <div v-if="controls" class="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-ink/90 px-2 text-paper" @pointermove.stop="wake">
        <button :class="btn" :aria-label="ui.back" @click="film.back()">‹</button>
        <button :class="btn" class="min-w-24" @click="film.toggle()">{{ done ? f.replay : playing ? ui.pause : ui.play }}</button>
        <button :class="btn" :aria-label="ui.next" @click="film.skip()">›</button>
        <span class="tnum ml-2 hidden shrink-0 text-note sm:inline">{{ sceneOf }}</span>
        <span class="mx-3 h-1 min-w-8 flex-1 bg-paper/30" aria-hidden="true"><span class="block h-full bg-paper" :style="{ width: `${progress * 100}%` }" /></span>
        <button :class="btn" @click="film.toggleMute()">{{ muted ? f.unmute : f.mute }}</button>
      </div>
    </div>

    <!-- small stage: title and caption in page type below it -->
    <div v-if="small && started && !done" class="border-b border-hair px-6 py-4" aria-live="off">
      <p class="caps tnum text-note font-semibold text-muted">{{ sceneOf }}</p>
      <p class="mt-1 text-lead font-semibold tracking-head">{{ scene.title }}</p>
      <p class="mt-3 text-body" :class="insight ? 'font-semibold' : ''">{{ line }}</p>
    </div>
  </div>
</template>
