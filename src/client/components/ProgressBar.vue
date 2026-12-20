<script setup lang="ts">
// Barra de progresso igual à do Controle Financeiro Pessoal:
// "R$ guardado de R$ total" + "X de 52 depósitos" e trilho fino.
// A largura anima (complemento da celebração), o visual é o de lá.
import { computed, onMounted, ref, watch } from 'vue'
import { formatCents, prefersReducedMotion } from '../utils'

const props = defineProps<{
  savedCents: number
  totalCents: number
  doneCount: number
  depositsCount: number
}>()

const percent = computed(() =>
  props.totalCents > 0 ? Math.min(100, (props.savedCents / props.totalCents) * 100) : 0
)
const completed = computed(() => props.depositsCount > 0 && props.doneCount === props.depositsCount)

const width = ref(0)
onMounted(() => {
  if (prefersReducedMotion()) {
    width.value = percent.value
    return
  }
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      width.value = percent.value
    })
  })
})
watch(percent, (value) => {
  width.value = value
})
</script>

<template>
  <div>
    <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-sm">
      <span class="tnum font-semibold text-[var(--text)]">
        {{ formatCents(savedCents) }}
        <span class="font-normal text-[var(--dim)]">de {{ formatCents(totalCents) }}</span>
      </span>
      <span class="text-xs text-[var(--dim)]">{{ doneCount }} de {{ depositsCount }} depósitos</span>
    </div>
    <span
      class="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[var(--surface-2)]"
      role="progressbar"
      :aria-valuenow="Math.round(percent)"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-label="`Progresso: ${Math.round(percent)}%`"
    >
      <span
        class="progress-fill block h-full rounded-full"
        :style="{
          width: `${width}%`,
          background: completed ? 'var(--income)' : 'var(--accent)'
        }"
      />
    </span>
  </div>
</template>
