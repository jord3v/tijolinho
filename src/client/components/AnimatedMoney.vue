<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { formatCents, prefersReducedMotion } from '../utils'

const props = withDefaults(defineProps<{ cents: number; duration?: number }>(), {
  duration: 800
})

const displayed = ref(0)
let frame = 0

function animateTo(target: number) {
  cancelAnimationFrame(frame)
  if (prefersReducedMotion()) {
    displayed.value = target
    return
  }
  const from = displayed.value
  if (from === target) return
  const start = performance.now()
  const tick = (now: number) => {
    const t = Math.min(1, (now - start) / props.duration)
    const eased = 1 - Math.pow(1 - t, 3)
    displayed.value = Math.round(from + (target - from) * eased)
    if (t < 1) frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
}

onMounted(() => animateTo(props.cents))
watch(
  () => props.cents,
  (value) => animateTo(value)
)
onBeforeUnmount(() => cancelAnimationFrame(frame))
</script>

<template>
  <span class="animated-money">{{ formatCents(displayed) }}</span>
</template>
