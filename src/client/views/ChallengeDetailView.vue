<script setup lang="ts">
// Detalhe do desafio igual ao do Controle Financeiro Pessoal:
// "Todos os desafios", cartão de cabeçalho com progresso e as semanas
// agrupadas por mês em cartões com a composição em cédulas,
// Depositar/Desfazer e "atrasado". A celebração do Guardei! entra
// como complemento ao confirmar o depósito.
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
import Celebration from '../components/Celebration.vue'

const route = useRoute()
const router = useRouter()
const store = useAppStore()
const challenge = ref<ChallengeDetail | null>(null)
const loading = ref(true)
const depositTarget = ref<ChallengeDeposit | null>(null)
const undoPending = ref(false)
const editing = ref(route.name === 'challenge-edit')
const celebration = ref<{ amountCents: number; weekNumber: number; milestone: number | null } | null>(
  null
)
const justDoneId = ref<string | null>(null)
let celebrationTimer: ReturnType<typeof setTimeout> | undefined
const today = todayIso()

const groups = computed(() => {
  const map = new Map<string, { label: string; deposits: ChallengeDeposit[] }>()
  for (const deposit of challenge.value?.deposits ?? []) {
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
  return deposit.completedAt === null && deposit.dueDate < today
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
    celebration.value = { amountCents: deposit.amountCents, weekNumber: deposit.weekNumber, milestone }
    justDoneId.value = deposit.id
    clearTimeout(celebrationTimer)
    celebrationTimer = setTimeout(
      () => {
        celebration.value = null
        justDoneId.value = null
      },
      milestone ? 2800 : 1900
    )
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
            <p class="mt-0.5 text-xs break-words text-[var(--dim)]">
              Semana 1 de {{ formatCents(challenge.initialAmountCents) }} · início em
              {{ formatDateBr(challenge.startDate) }}
            </p>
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

      <section
        v-for="group in groups"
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
                Sem. {{ deposit.weekNumber }}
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
              {{ formatDateBr(deposit.dueDate).slice(0, 5) }}{{ isLate(deposit) ? ' · atrasado' : '' }}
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

      <Celebration
        v-if="celebration"
        :amount-cents="celebration.amountCents"
        :week-number="celebration.weekNumber"
        :milestone="celebration.milestone"
      />
    </div>
  </main>
</template>
