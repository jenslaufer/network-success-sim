<script setup>
// Under the network: one play/pause/watch-again button, the legend (desktop), the counter.
const props = defineProps({ ui: Object, model: String, mark: String, running: Boolean, complete: Boolean, graph: Object })
const emit = defineEmits(['toggle', 'again'])
const count = () => (props.model === 'er' ? (props.graph?.edges?.length ?? 0) / 2 : (props.graph?.n ?? 0))
</script>

<template>
  <div class="flex h-12 shrink-0 items-center justify-between gap-6 pl-1 pr-4 wide:border-t wide:border-hair lg:h-24 lg:px-8">
    <button
      v-if="complete"
      class="ix inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap px-3 text-ui font-medium hover:bg-surface lg:border lg:border-hair lg:px-4 lg:hover:border-ink"
      :title="ui.againHint"
      @click="emit('again')"
    >
      <span aria-hidden="true">↻</span>{{ ui.again }}
    </button>
    <button
      v-else
      class="ix inline-flex h-11 min-w-11 items-center gap-2 px-3 text-ui font-medium hover:bg-surface lg:border lg:border-hair lg:px-4 lg:hover:border-ink"
      :aria-label="running ? ui.pause : ui.play"
      @click="emit('toggle')"
    >
      <svg v-if="running" width="12" height="14" viewBox="0 0 12 14" aria-hidden="true"><path d="M1 0h3v14H1zM8 0h3v14H8z" fill="currentColor" /></svg>
      <svg v-else width="12" height="14" viewBox="0 0 12 14" aria-hidden="true"><path d="M0 0l12 7-12 7z" fill="currentColor" /></svg>
      <span class="hidden lg:inline">{{ running ? ui.pause : ui.play }}</span>
    </button>

    <ul class="hidden items-center gap-5 whitespace-nowrap text-note text-ink2 xl:flex">
      <!-- with the quality scale, the size key only where there is room -->
      <li class="items-center gap-2" :class="model === 'fitness' ? 'hidden 2xl:flex' : 'flex'">
        <svg width="34" height="16" viewBox="0 0 34 16" aria-hidden="true" class="fill-node">
          <circle cx="4" cy="8" r="2.5" /><circle cx="13" cy="8" r="4" /><circle cx="26" cy="8" r="6.5" />
        </svg>
        {{ ui.size }}
      </li>
      <li v-if="model === 'fitness'" class="flex items-center gap-2">
        <span class="h-2 w-10 bg-linear-to-r from-quality-low to-quality-high" aria-hidden="true" />
        {{ ui.qualityScale }}
      </li>
      <li v-if="mark === 'top5' || mark === 'hub'" class="flex items-center gap-2">
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="8" r="4" class="fill-node" /><circle cx="8" cy="8" r="7" fill="none" class="stroke-ink" stroke-width="1.25" />
        </svg>
        {{ mark === 'hub' ? ui.hubMark : ui.top5 }}
      </li>
      <li class="flex items-center gap-2">
        <svg v-if="model === 'er'" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M2 13L14 3" class="stroke-accent" stroke-width="2" stroke-linecap="round" />
        </svg>
        <svg v-else width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" class="fill-accent">
          <circle cx="8" cy="8" r="7" fill-opacity=".14" /><circle cx="8" cy="8" r="4" />
        </svg>
        {{ model === 'er' ? ui.newestLink : ui.newest }}
      </li>
    </ul>

    <p class="tnum flex shrink-0 items-baseline gap-1 text-ui text-muted lg:gap-2">
      <span class="font-semibold text-ink lg:text-n39 lg:font-light lg:tracking-tight">{{ count() }}</span>
      {{ model === 'er' ? ui.links : ui.dots }}
    </p>
  </div>
</template>
