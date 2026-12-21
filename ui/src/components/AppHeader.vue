<script setup>
// Title, a link to volume 2, Tour/Explore/Structures/Spreading/Film, the other language. One row, never wraps.
import { ref } from 'vue'
import { volume2Href } from '../content.js'

const MODES = ['tour', 'explore', 'structures', 'spreading', 'film']

defineProps({ ui: Object, lang: String, mode: String })
const emit = defineEmits(['mode', 'lang'])
const open = ref(false)
const pick = (m) => {
  open.value = false
  emit('mode', m)
}
const seg = (on) => (on ? 'bg-ink text-paper' : 'hover:bg-surface')
</script>

<template>
  <header class="flex h-12 shrink-0 items-center justify-between border-b border-hair pl-4 lg:h-14 lg:px-8">
    <div class="flex min-w-0 items-baseline gap-4">
      <h1 class="truncate text-ui font-semibold tracking-tight lg:text-lead lg:tracking-head">{{ ui.title }}</h1>
      <a
        :href="volume2Href(lang)"
        class="ix hidden truncate text-note text-muted underline decoration-hair underline-offset-4 hover:text-ink hover:decoration-ink md:inline"
      >
        {{ ui.volume2 }}
      </a>
    </div>
    <div class="flex shrink-0 items-center lg:gap-4">
      <!-- phone: a two-item menu -->
      <div class="relative lg:hidden" @focusout="(e) => !e.currentTarget.contains(e.relatedTarget) && (open = false)">
        <button class="ix inline-flex h-11 items-center gap-1 px-2 text-ui font-medium hover:bg-surface" :aria-expanded="open" aria-haspopup="true" @click="open = !open">
          {{ ui[mode] }}
          <svg width="10" height="6" viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" /></svg>
        </button>
        <ul v-if="open" class="absolute right-0 top-full z-30 min-w-40 border border-ink bg-paper">
          <li v-for="m in MODES" :key="m">
            <button class="ix flex h-11 w-full items-center px-4 text-left text-ui font-medium" :class="seg(mode === m)" :aria-current="mode === m" @click="pick(m)">
              {{ ui[m] }}
            </button>
          </li>
        </ul>
      </div>
      <!-- desktop: segmented control -->
      <div role="group" :aria-label="ui.mode" class="hidden border border-ink lg:flex">
        <button v-for="m in MODES" :key="m" class="ix h-11 px-4 text-ui font-medium" :class="seg(mode === m)" :aria-pressed="mode === m" @click="pick(m)">
          {{ ui[m] }}
        </button>
      </div>
      <button class="ix h-11 w-11 text-note font-semibold tracking-label hover:bg-surface" :aria-label="ui.langSwitch" @click="emit('lang')">
        {{ ui.langOther }}
      </button>
    </div>
  </header>
</template>
