<script setup lang="ts">
// Grade das caixinhas igual à do Controle Financeiro Pessoal: só a
// imagem real da nota (efígie, sem texto), 4 por linha no celular,
// depositada opaca com check verde e × para desfazer, tocar deposita.
// O "Ocultar as já depositadas" é salvo por desafio (no servidor).
import { computed, ref } from 'vue'
import { formatCents } from '../utils'
import type { ChallengeDeposit, ChallengeDetail } from '../../shared/types'
import { NOTE_IMAGES } from '../notes'

const props = defineProps<{
  challenge: ChallengeDetail
  undoPending: boolean
  justDoneId: string | null
}>()
const emit = defineEmits<{
  deposit: [d: ChallengeDeposit]
  undo: [d: ChallengeDeposit]
  toggleHide: [hide: boolean]
}>()

const hideDone = ref(props.challenge.hideCompleted)
function onToggle(event: Event) {
  hideDone.value = (event.target as HTMLInputElement).checked
  emit('toggleHide', hideDone.value)
}

const doneCount = computed(
  () => props.challenge.deposits.filter((d) => d.completedAt !== null).length
)
const visible = computed(() =>
  hideDone.value
    ? props.challenge.deposits.filter((d) => d.completedAt === null)
    : props.challenge.deposits
)
</script>

<template>
  <div>
    <div class="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <label class="flex cursor-pointer items-center gap-2 text-sm text-[var(--text)]">
        <input
          type="checkbox"
          aria-label="Ocultar as já depositadas"
          :checked="hideDone"
          class="h-4 w-4 shrink-0"
          :style="{ accentColor: 'var(--accent)' }"
          @change="onToggle"
        />
        Ocultar as já depositadas
      </label>
      <span class="tnum text-xs text-[var(--dim)]">
        {{ doneCount }} de {{ challenge.deposits.length }} depositadas
      </span>
    </div>
    <p
      v-if="visible.length === 0"
      class="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-4 py-10 text-center text-sm text-[var(--dim)]"
    >
      {{
        challenge.deposits.length === 0
          ? 'Este desafio ainda não tem caixinhas.'
          : 'Todas as caixinhas já foram depositadas. Desmarque a opção acima para ver as notas de novo.'
      }}
    </p>
    <div v-else class="grid grid-cols-4 gap-3 sm:grid-cols-5 sm:gap-4 lg:grid-cols-6">
      <template v-for="d in visible" :key="d.id">
        <div v-if="d.completedAt !== null" class="relative" :class="{ 'just-done': justDoneId === d.id }">
          <img
            :src="NOTE_IMAGES[d.amountCents]"
            :alt="`Nota de ${formatCents(d.amountCents)}`"
            loading="lazy"
            class="box-note block aspect-[577/336] w-full rounded-[var(--radius)] opacity-35"
          />
          <span
            class="absolute top-1.5 left-1.5 flex h-6 w-6 items-center justify-center rounded-full text-white"
            :style="{ background: 'var(--income)' }"
            aria-hidden="true"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="M20 6 9 17l-5-5" />
            </svg>
          </span>
          <button
            type="button"
            :aria-label="`Desfazer depósito da caixinha ${d.position} de ${formatCents(d.amountCents)}`"
            class="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/45 text-sm text-white"
            :disabled="undoPending"
            @click="emit('undo', d)"
          >
            ×
          </button>
        </div>
        <button
          v-else
          type="button"
          :aria-label="`Depositar caixinha ${d.position} de ${formatCents(d.amountCents)}`"
          class="block rounded-[var(--radius)] transition hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          @click="emit('deposit', d)"
        >
          <img
            :src="NOTE_IMAGES[d.amountCents]"
            :alt="`Nota de ${formatCents(d.amountCents)}`"
            loading="lazy"
            class="block aspect-[577/336] w-full rounded-[var(--radius)]"
          />
        </button>
      </template>
    </div>
  </div>
</template>
