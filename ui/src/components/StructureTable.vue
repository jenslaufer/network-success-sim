<script setup>
// The six numbers of all four structures; the one on screen highlighted. Same table as the prerender.
import { computed } from 'vue'
import { tableRows } from '../lib/structures.js'

const props = defineProps({ ui: Object, kinds: Array, facts: Object, kind: String })
const ids = computed(() => props.kinds.map((k) => k.id))
const rows = computed(() => tableRows(props.ui, props.facts, ids.value))
const own = (i) => ids.value[i] === props.kind
</script>

<template>
  <div class="mt-8 overflow-x-auto">
  <table class="w-full border-b border-hair text-note">
    <caption class="caption-bottom pt-2 text-left text-muted">{{ ui.tableCaption }}</caption>
    <thead>
      <tr>
        <td />
        <th v-for="(k, i) in kinds" :key="k.id" scope="col" class="min-w-14 hyphens-auto px-1 pb-2 text-right font-semibold" :class="own(i) && 'bg-surface'">{{ k.name }}</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="r in rows" :key="r.id" class="border-t border-hair">
        <th scope="row" class="py-2 pr-2 text-left font-medium" :title="r.help">{{ r.label }}</th>
        <td v-for="(v, i) in r.values" :key="i" class="tnum px-1 py-2 text-right" :class="own(i) && 'bg-surface font-semibold'">{{ v }}</td>
      </tr>
    </tbody>
  </table>
  </div>
</template>
