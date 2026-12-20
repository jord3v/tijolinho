<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { prefersReducedMotion } from '../utils'

const props = withDefaults(defineProps<{ percent: number; large?: boolean }>(), {
  large: false
})

const width = ref(0)

function clamp(value: number) {
  return Math.min(100, Math.max(0, value))
}

onMounted(() => {
  if (prefersReducedMotion()) {
    width.value = clamp(props.percent)
    return
  }
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      width.value = clamp(props.percent)
    })
  })
})
watch(
  () => props.percent,
  (value) => {
    width.value = clamp(value)
  }
)
</script>

<template>
  <div
    class="progress"
    :class="{ 'progress-large': large }"
    role="progressbar"
    :aria-valuenow="Math.round(clamp(percent))"
    aria-valuemin="0"
    aria-valuemax="100"
    :aria-label="`Progresso: ${Math.round(clamp(percent))}%`"
  >
    <div class="progress-bar" :style="{ width: `${width}%` }">
      <span class="progress-shine" aria-hidden="true" />
    </div>
  </div>
</template>
