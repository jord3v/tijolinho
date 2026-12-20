<script setup lang="ts">
// Grade das caixinhas igual à do Controle Financeiro Pessoal: só a
// imagem real da nota (efígie, sem texto), 4 por linha no celular,
// depositada opaca com check verde e × para desfazer.
// O "Ocultar as já depositadas" é salvo por desafio (no servidor).
// Seleção direta: tocar numa caixinha pendente já seleciona (anel
// azul grosso + check azul, sem opacidade — diferente da já
// depositada) e a barra de baixo aparece para depositar 1 ou várias.
import { computed } from 'vue'
import { formatCents } from '../utils'
import type { ChallengeDeposit, ChallengeDetail } from '../../shared/types'
import { NOTE_IMAGES } from '../notes'
import { Check, X } from 'lucide-vue-next'

const props = defineProps<{
  challenge: ChallengeDetail
  undoPending: boolean
  justDoneIds: string[]
  selectedIds: string[]
}>()
const emit = defineEmits<{
  undo: [d: ChallengeDeposit]
  toggleHide: [hide: boolean]
  toggleSelect: [d: ChallengeDeposit]
}>()

function onToggle(event: Event) {
  emit('toggleHide', (event.target as HTMLInputElement).checked)
}

const doneCount = computed(
  () => props.challenge.deposits.filter((d) => d.completedAt !== null).length
)
const visible = computed(() =>
  props.challenge.hideCompleted
    ? props.challenge.deposits.filter((d) => d.completedAt === null)
    : props.challenge.deposits
)
const isSelected = (d: ChallengeDeposit) => props.selectedIds.includes(d.id)
</script>

<template>
  <div>
    <div class="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
      <label class="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-[var(--text)]">
        <input
          type="checkbox"
          aria-label="Ocultar as já depositadas"
          :checked="challenge.hideCompleted"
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
        <div
          v-if="d.completedAt !== null"
          class="relative"
          :class="{ 'just-done': justDoneIds.includes(d.id) }"
        >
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
            <Check :size="14" :stroke-width="2.5" aria-hidden="true" />
          </span>
          <button
            type="button"
            :aria-label="`Desfazer depósito da caixinha ${d.position} de ${formatCents(d.amountCents)}`"
            class="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/45 text-white"
            :disabled="undoPending"
            @click="emit('undo', d)"
          >
            <X :size="14" :stroke-width="2.5" aria-hidden="true" />
          </button>
        </div>
        <button
          v-else
          type="button"
          :aria-label="`${isSelected(d) ? 'Desmarcar' : 'Selecionar'} caixinha ${d.position} de ${formatCents(d.amountCents)}`"
          :aria-pressed="isSelected(d)"
          class="relative block min-h-11 rounded-[var(--radius)] transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
          :style="
            isSelected(d)
              ? { boxShadow: '0 0 0 3px var(--accent)', background: 'var(--accent-soft)' }
              : { boxShadow: '0 0 0 1px var(--border)' }
          "
          @click="emit('toggleSelect', d)"
        >
          <img
            :src="NOTE_IMAGES[d.amountCents]"
            :alt="`Nota de ${formatCents(d.amountCents)}`"
            loading="lazy"
            class="block aspect-[577/336] w-full rounded-[var(--radius)]"
          />
          <span
            class="absolute top-1.5 left-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2"
            :style="
              isSelected(d)
                ? { background: 'var(--accent)', borderColor: 'var(--accent)', color: '#fff' }
                : { background: 'rgb(255 255 255 / .85)', borderColor: 'var(--dim)', color: 'transparent' }
            "
            aria-hidden="true"
          >
            <Check :size="14" :stroke-width="3" aria-hidden="true" />
          </span>
        </button>
      </template>
    </div>
  </div>
</template>
