<script setup>
// The spreading page's controls: structure, contagion strength p (slider, commits on release),
// need for persuasion θ, conversation length d, and where to start.
import { ref, watch } from 'vue'

const props = defineProps({ ui: Object, t: Object, kinds: Array, kind: String, p: Number, theta: Number, d: Number, role: String, byRole: Boolean, roles: Array })
const emit = defineEmits(['kind', 'update:p', 'update:theta', 'update:d', 'role'])
const live = ref(Math.round(props.p * 100)) // shown while dragging; the run restarts on release
watch(() => props.p, (v) => (live.value = Math.round(v * 100)))
const chip = (on) => (on ? 'border-ink bg-ink text-paper' : 'border-hair hover:border-ink hover:bg-surface')
const btn = 'ix h-11 min-w-11 border px-3 text-note font-medium lg:text-ui'
const label = 'caps text-note font-semibold'
</script>

<template>
  <div class="flex flex-col gap-6">
    <fieldset>
      <legend :class="label">{{ ui.kind }}</legend>
      <div class="mt-3 flex flex-wrap gap-2">
        <button v-for="k in kinds" :key="k.id" :class="[btn, chip(kind === k.id)]" :aria-pressed="kind === k.id" @click="emit('kind', k.id)">{{ k.name }}</button>
      </div>
    </fieldset>

    <div>
      <label for="spread-p" :class="label">{{ t.p_label }}</label>
      <div class="mt-2 flex items-center gap-4">
        <input
          id="spread-p"
          type="range"
          min="1"
          max="100"
          step="1"
          :value="live"
          :aria-valuetext="`${live} %`"
          class="ix h-11 min-w-0 flex-1 accent-ink"
          @input="(e) => (live = Number(e.target.value))"
          @change="(e) => emit('update:p', Number(e.target.value) / 100)"
        />
        <output for="spread-p" class="tnum w-14 text-right text-ui font-semibold">{{ live }}&nbsp;%</output>
      </div>
    </div>

    <fieldset>
      <legend :class="label">{{ t.theta_label }}</legend>
      <div class="mt-3 flex gap-2">
        <button v-for="n in 3" :key="n" :class="[btn, chip(theta === n)]" :aria-pressed="theta === n" @click="emit('update:theta', n)">{{ n }}</button>
      </div>
      <p class="mt-2 text-note text-muted">{{ t.theta_help[theta - 1] }}</p>
    </fieldset>

    <fieldset>
      <legend :class="label">{{ t.d_label }}</legend>
      <div class="mt-3 flex gap-2">
        <button v-for="n in 5" :key="n" :class="[btn, chip(d === n)]" :aria-pressed="d === n" @click="emit('update:d', n)">{{ n }}</button>
      </div>
    </fieldset>

    <fieldset>
      <legend :class="label">{{ ui.seedFrom }}</legend>
      <div class="mt-3 flex flex-wrap gap-2">
        <button v-for="r in roles" :key="r" :class="[btn, chip(byRole && role === r)]" :aria-pressed="byRole && role === r" @click="emit('role', r)">{{ t.roles[r] }}</button>
      </div>
      <p class="mt-3 text-note font-medium">{{ t.tap_hint }}</p>
      <p class="mt-1 text-note text-muted">{{ t.seed_note }}</p>
    </fieldset>
  </div>
</template>
