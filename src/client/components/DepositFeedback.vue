<script setup lang="ts">
// Feedback discreto ao confirmar um depósito: check fino desenhado e
// uma linha de texto. Sem moedas caindo, sem cofrinho, sem confete —
// o Jorge achou a celebração anterior cafona.
import { formatCents } from '../utils'

defineProps<{
  amountCents: number
  label: string
  milestone: number | null
}>()
</script>

<template>
  <div class="deposit-feedback" aria-live="polite" role="status">
    <svg class="deposit-feedback-check" viewBox="0 0 52 52" aria-hidden="true">
      <circle class="check-circle" cx="26" cy="26" r="24" fill="none" />
      <path class="check-mark" fill="none" d="M15 27l7.5 7.5L37 19" />
    </svg>
    <div class="min-w-0">
      <p class="deposit-feedback-title">
        {{ milestone === 100 ? 'Desafio concluído' : milestone ? `${milestone}% da meta` : 'Guardei!' }}
      </p>
      <p class="deposit-feedback-sub">{{ label }} · +{{ formatCents(amountCents) }} guardados</p>
    </div>
  </div>
</template>
