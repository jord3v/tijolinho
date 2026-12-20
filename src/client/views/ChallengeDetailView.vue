<script setup lang="ts">
// Detalhe do desafio igual ao do Controle Financeiro Pessoal:
// "Todos os desafios", cartão de cabeçalho com progresso; 52 semanas
// agrupadas por mês com composição em cédulas e "atrasado";
// caixinhas em grade de notas com ocultar as depositadas. Ao
// confirmar o depósito, feedback discreto (check fino), sem festa.
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { api } from '../api'
import { useAppStore } from '../stores/app'
import { formatCents, formatDateBr, monthLabel, todayIso } from '../utils'
import type { ChallengeDeposit, ChallengeDetail } from '../../shared/types'
import Modal from '../components/Modal.vue'
import ChallengeForm from '../components/ChallengeForm.vue'
import DepositModal from '../components/DepositModal.vue'
import NoteGroup from '../components/NoteGroup.vue'
import ProgressBar from '../components/ProgressBar.vue'
import BoxesDetail from '../components/BoxesDetail.vue'
import DepositFeedback from '../components/DepositFeedback.vue'
import { DIFFICULTY_LABELS } from '../../shared/challenge'

const route = useRoute()
const router = useRouter()
const store = useAppStore()
const challenge = ref<ChallengeDetail | null>(null)
const loading = ref(true)
const depositTarget = ref<ChallengeDeposit | null>(null)
const undoPending = ref(false)
const editing = ref(route.name === 'challenge-edit')
const feedback = ref<{ amountCents: number; label: string; milestone: number | null } | null>(null)
const justDoneId = ref<string | null>(null)
let feedbackTimer: ReturnType<typeof setTimeout> | undefined
const today = todayIso()

const groups = computed(() => {
  const map = new Map<string, { label: string; deposits: ChallengeDeposit[] }>()
  for (const deposit of challenge.value?.deposits ?? []) {
    if (!deposit.dueDate) continue
    const key = deposit.dueDate.slice(0, 7)
    const [year = '0', month = '0'] = key.split('-')
    const entry = map.get(key) ?? { label: monthLabel(Number(year), Number(month)), deposits: [] }
    entry.deposits.push(deposit)
    map.set(key, entry)
  }
  return [...map.values()]
})

onMounted(async () => {
  try {
    const data = await api<{ challenge: ChallengeDetail }>(`/api/challenges/${route.params.id}`)
    challenge.value = data.challenge
  } catch (error) {
    store.toast(error instanceof Error ? error.message : 'Desafio não encontrado.', true)
    await router.replace('/desafios')
  } finally {
    loading.value = false
  }
})

function isLate(deposit: ChallengeDeposit): boolean {
  return deposit.completedAt === null && deposit.dueDate !== null && deposit.dueDate < today
}

const challengeMeta = computed(() => {
  const c = challenge.value
  if (!c) return ''
  if (c.type === 'weeks52') {
    return `Semana 1 de ${formatCents(c.initialAmountCents ?? 0)} · início em ${formatDateBr(c.startDate ?? '')}`
  }
  return `${c.depositCount ?? c.deposits.length} caixinhas · notas de ${c.notesCents
    .map((v) => formatCents(v))
    .join(', ')} · nível ${DIFFICULTY_LABELS[c.difficulty ?? 'medio']}`
})

async function onToggleHide(hide: boolean) {
  if (!challenge.value) return
  try {
    const data = await api<{ challenge: ChallengeDetail }>(
      `/api/challenges/${challenge.value.id}/preferences`,
      { method: 'PATCH', body: JSON.stringify({ hideCompleted: hide }) }
    )
    challenge.value = data.challenge
  } catch (error) {
    store.toast(error instanceof Error ? error.message : 'Não foi possível salvar.', true)
  }
}

function onDepositDone(updated: ChallengeDetail) {
  const deposit = depositTarget.value
  const percentBefore = challenge.value?.progressPercent ?? 0
  challenge.value = updated
  depositTarget.value = null
  if (deposit) {
    const milestone =
      [25, 50, 75, 100].find(
        (mark) => percentBefore < mark && updated.progressPercent >= mark
      ) ?? null
    feedback.value = {
      amountCents: deposit.amountCents,
      label:
        updated.type === 'weeks52' ? `Semana ${deposit.position}` : `Caixinha ${deposit.position}`,
      milestone
    }
    justDoneId.value = deposit.id
    clearTimeout(feedbackTimer)
    feedbackTimer = setTimeout(() => {
      feedback.value = null
      justDoneId.value = null
    }, 2200)
  }
}

async function onUndo(deposit: ChallengeDeposit) {
  if (!challenge.value || undoPending.value) return
  undoPending.value = true
  try {
    const data = await api<{ challenge: ChallengeDetail }>(
      `/api/challenges/${challenge.value.id}/deposits/${deposit.id}`,
      { method: 'PATCH', body: JSON.stringify({ completed: false }) }
    )
    challenge.value = data.challenge
    store.toast('Depósito desfeito.')
  } catch (error) {
    store.toast(error instanceof Error ? error.message : 'Não foi possível desfazer.', true)
  } finally {
    undoPending.value = false
  }
}

function closeEdit() {
  editing.value = false
  if (route.name === 'challenge-edit' && challenge.value) {
    void router.replace(`/desafios/${challenge.value.id}`)
  }
}

function onEditDone(updated: ChallengeDetail) {
  challenge.value = updated
  closeEdit()
}

async function onDeleted() {
  editing.value = false
  await router.replace('/desafios')
}
</script>

<template>
  <main class="page">
    <section v-if="loading" aria-hidden="true" class="space-y-4">
      <div class="skeleton" style="height: 1.25rem; max-width: 12rem" />
      <div class="skeleton" style="height: 8rem" />
      <div class="skeleton" style="height: 14rem" />
    </section>

    <div v-else-if="challenge" class="space-y-4">
      <RouterLink
        to="/desafios"
        class="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--accent)]"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="m12 19-7-7 7-7" />
          <path d="M19 12H5" />
        </svg>
        Todos os desafios
      </RouterLink>

      <section class="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4">
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div class="min-w-0">
            <h3 class="font-display text-lg font-bold break-words text-[var(--text)]">
              {{ challenge.name }}
            </h3>
            <p class="mt-0.5 text-xs break-words text-[var(--dim)]">{{ challengeMeta }}</p>
          </div>
          <div class="flex shrink-0 items-center gap-2">
            <span
              v-if="challenge.completedCount === challenge.deposits.length"
              class="text-xs font-medium"
              :style="{ color: 'var(--income)' }"
            >
              Concluído
            </span>
            <button type="button" class="btn-ghost-outline" @click="editing = true">
              <span class="inline-flex items-center gap-1.5">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path
                    d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"
                  />
                  <path d="m15 5 4 4" />
                </svg>
                Editar
              </span>
            </button>
          </div>
        </div>
        <div class="mt-3">
          <ProgressBar
            :saved-cents="challenge.savedCents"
            :total-cents="challenge.totalCents"
            :done-count="challenge.completedCount"
            :deposits-count="challenge.deposits.length"
          />
        </div>
      </section>

      <BoxesDetail
        v-if="challenge.type === 'boxes'"
        :challenge="challenge"
        :undo-pending="undoPending"
        :just-done-id="justDoneId"
        @deposit="depositTarget = $event"
        @undo="onUndo"
        @toggle-hide="onToggleHide"
      />

      <section
        v-for="group in challenge.type === 'weeks52' ? groups : []"
        :key="group.label"
        class="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-4 py-2"
      >
        <div class="flex flex-wrap items-baseline justify-between gap-2 py-2">
          <h4 class="font-display text-base font-semibold text-[var(--text)]">{{ group.label }}</h4>
          <span class="tnum text-xs text-[var(--dim)]">
            {{
              formatCents(
                group.deposits.reduce(
                  (sum, deposit) => sum + (deposit.completedAt !== null ? deposit.amountCents : 0),
                  0
                )
              )
            }}
            de
            {{ formatCents(group.deposits.reduce((sum, deposit) => sum + deposit.amountCents, 0)) }}
          </span>
        </div>
        <div class="grid grid-cols-3 items-start gap-2 pb-3 sm:grid-cols-4 lg:grid-cols-6">
          <div
            v-for="deposit in group.deposits"
            :key="deposit.id"
            class="week-card rounded-lg border border-[var(--border)] p-2"
            :class="{ 'just-done': justDoneId === deposit.id }"
            :style="
              deposit.completedAt !== null ? { background: 'var(--income-soft)' } : undefined
            "
          >
            <span class="flex items-center justify-between gap-1">
              <span class="text-[11px] font-medium text-[var(--dim)]">
                Sem. {{ deposit.position }}
              </span>
              <svg
                v-if="deposit.completedAt !== null"
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.5"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
                :style="{ color: 'var(--income)' }"
              >
                <path d="M20 6 9 17l-5-5" />
              </svg>
            </span>
            <span class="tnum block text-sm font-semibold text-[var(--text)]">
              {{ formatCents(deposit.amountCents) }}
            </span>
            <NoteGroup :cents="deposit.amountCents" />
            <span
              class="mt-1 block text-[10px]"
              :style="{ color: isLate(deposit) ? 'var(--warn)' : 'var(--dim)' }"
            >
              {{ formatDateBr(deposit.dueDate ?? '').slice(0, 5) }}{{ isLate(deposit) ? ' · atrasado' : '' }}
            </span>
            <span class="mt-1.5 block">
              <button
                v-if="deposit.completedAt !== null"
                type="button"
                class="w-full text-center text-[11px] font-medium text-[var(--expense)] disabled:opacity-50"
                :disabled="undoPending"
                @click="onUndo(deposit)"
              >
                Desfazer
              </button>
              <button
                v-else
                type="button"
                class="w-full rounded-md bg-[var(--accent)] px-2 py-1.5 text-[11px] font-semibold text-white disabled:opacity-50"
                @click="depositTarget = deposit"
              >
                Depositar
              </button>
            </span>
          </div>
        </div>
      </section>

      <DepositModal
        v-if="depositTarget"
        :challenge="challenge"
        :deposit="depositTarget"
        @close="depositTarget = null"
        @done="onDepositDone"
      />

      <Modal v-if="editing" title="Editar desafio" @close="closeEdit">
        <ChallengeForm
          :challenge="challenge"
          @done="onEditDone"
          @deleted="onDeleted"
          @close="closeEdit"
        />
      </Modal>

      <DepositFeedback
        v-if="feedback"
        :amount-cents="feedback.amountCents"
        :label="feedback.label"
        :milestone="feedback.milestone"
      />
    </div>
  </main>
</template>
