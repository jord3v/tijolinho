<script setup lang="ts">
import { computed } from 'vue'
import { formatCents } from '../utils'
import PiggyBank from './PiggyBank.vue'

const props = defineProps<{
  amountCents: number
  weekNumber: number
  milestone: number | null
}>()

const coins = Array.from({ length: 10 }, (_, i) => ({
  left: 6 + i * 9.5,
  delay: (i % 5) * 0.09,
  drift: ((i * 37) % 41) - 20,
  size: 22 + ((i * 13) % 14)
}))

const confetti = Array.from({ length: 36 }, (_, i) => ({
  left: (i * 29) % 100,
  delay: ((i * 17) % 40) / 100,
  drift: ((i * 53) % 121) - 60,
  rotate: (i * 47) % 360,
  color: ['#1d4ed8', '#38bdf8', '#fbbf24', '#93c5fd', '#f59e0b'][i % 5]
}))

const headline = computed(() =>
  props.milestone === 100
    ? 'Desafio concluído!'
    : props.milestone
      ? `${props.milestone}% da meta!`
      : 'Guardei!'
)
</script>

<template>
  <div class="celebration" aria-live="polite" role="status">
    <template v-if="milestone">
      <span
        v-for="(piece, index) in confetti"
        :key="`c-${index}`"
        class="confetti-piece"
        :style="{
          left: `${piece.left}%`,
          background: piece.color,
          animationDelay: `${piece.delay}s`,
          '--drift': `${piece.drift}px`,
          '--spin': `${piece.rotate + 540}deg`
        }"
        aria-hidden="true"
      />
    </template>

    <div class="celebration-card">
      <span
        v-for="(coin, index) in coins"
        :key="`coin-${index}`"
        class="falling-coin"
        :style="{
          left: `${coin.left}%`,
          width: `${coin.size}px`,
          height: `${coin.size}px`,
          animationDelay: `${coin.delay}s`,
          '--drift': `${coin.drift}px`
        }"
        aria-hidden="true"
      >
        R$
      </span>

      <PiggyBank :size="118" :animated="false" class="celebration-piggy" />

      <svg class="celebration-check" viewBox="0 0 52 52" aria-hidden="true">
        <circle class="check-circle" cx="26" cy="26" r="24" fill="none" />
        <path class="check-mark" fill="none" d="M14 27l8 8 16-17" />
      </svg>

      <p class="celebration-title">{{ headline }}</p>
      <p class="celebration-sub">
        Semana {{ weekNumber }} · +{{ formatCents(amountCents) }} no cofrinho
      </p>
    </div>
  </div>
</template>
