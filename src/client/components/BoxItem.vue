<script setup lang="ts">
// Uma caixinha da grade. Componente próprio com props primitivas:
// ao selecionar/deselecionar ou filtrar, o Vue só atualiza o item
// que mudou, sem re-renderizar as 200 caixinhas (delay no celular).
import { formatCents } from '../utils'
import type { ChallengeDeposit } from '../../shared/types'
import { NOTE_IMAGES } from '../notes'
import { Check, X } from 'lucide-vue-next'

defineProps<{
  deposit: ChallengeDeposit
  selected: boolean
  justDone: boolean
}>()
const emit = defineEmits<{
  undo: [d: ChallengeDeposit]
  toggleSelect: [d: ChallengeDeposit]
}>()
</script>

<template>
  <div
    v-if="deposit.completedAt !== null"
    class="box-done relative"
    :class="{ 'just-done': justDone }"
  >
    <img
      :src="NOTE_IMAGES[deposit.amountCents]"
      :alt="`Nota de ${formatCents(deposit.amountCents)}`"
      loading="lazy"
      decoding="async"
      class="box-note block aspect-[577/336] w-full rounded-[var(--radius)] opacity-35"
    />
    <span
      class="absolute top-1.5 left-1.5 flex h-6 w-6 items-center justify-center rounded-full text-white"
      :style="{ background: 'var(--income)' }"
      aria-hidden="true"
    >
      <Check :size="14" :stroke-width="2.5" aria-hidden="true" />
    </span>
    <button
      type="button"
      :aria-label="`Desfazer depósito da caixinha ${deposit.position} de ${formatCents(deposit.amountCents)}`"
      class="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/45 text-white"
      @click="emit('undo', deposit)"
    >
      <X :size="14" :stroke-width="2.5" aria-hidden="true" />
    </button>
  </div>
  <button
    v-else
    type="button"
    :aria-label="`${selected ? 'Desmarcar' : 'Selecionar'} caixinha ${deposit.position} de ${formatCents(deposit.amountCents)}`"
    :aria-pressed="selected"
    class="relative block min-h-11 rounded-[var(--radius)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
    :style="
      selected
        ? { boxShadow: '0 0 0 3px var(--accent)', background: 'var(--accent-soft)' }
        : { boxShadow: '0 0 0 1px var(--border)' }
    "
    @click="emit('toggleSelect', deposit)"
  >
    <img
      :src="NOTE_IMAGES[deposit.amountCents]"
      :alt="`Nota de ${formatCents(deposit.amountCents)}`"
      loading="lazy"
      decoding="async"
      class="block aspect-[577/336] w-full rounded-[var(--radius)]"
    />
    <span
      class="absolute top-1.5 left-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2"
      :style="
        selected
          ? { background: 'var(--accent)', borderColor: 'var(--accent)', color: '#fff' }
          : { background: 'rgb(255 255 255 / .85)', borderColor: 'var(--dim)', color: 'transparent' }
      "
      aria-hidden="true"
    >
      <Check :size="14" :stroke-width="3" aria-hidden="true" />
    </span>
  </button>
</template>
