<script setup>
// The film's transcript below the player: the same markup as the prerendered page (lib/transcript.js), text escaped there.
import { filmTranscript } from '../lib/transcript.js'

defineProps({ film: Object, ui: Object })
</script>

<template>
  <div v-html="filmTranscript(film, ui)" />
</template>
