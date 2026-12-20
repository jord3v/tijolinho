<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { api } from '../api'
import { useAppStore } from '../stores/app'
import { WEEKDAY_LABELS, formatCents, formatDateBr } from '../utils'
import type { ChallengeDeposit, ChallengeDetail } from '../../shared/types'
import ConfirmModal from '../components/ConfirmModal.vue'
import AnimatedMoney from '../components/AnimatedMoney.vue'
import Celebration from '../components/Celebration.vue'
import ProgressBar from '../components/ProgressBar.vue'

const route = useRoute()
const router = useRouter()
const store = useAppStore()
const challenge = ref<ChallengeDetail | null>(null)
const loading = ref(true)
const togglingId = ref<string | null>(null)
const confirmingDelete = ref(false)
const celebration = ref<{ amountCents: number; weekNumber: number; milestone: number | null } | null>(null)
const justDoneId = ref<string | null>(null)
let celebrationTimer: ReturnType<typeof setTimeout> | undefined
const deleting = ref(false)

const percentLabel = computed(() =>
  challenge.value
    ? `${challenge.value.progressPercent.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
    : '0%'
)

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

async function toggle(deposit: ChallengeDeposit) {
  if (!challenge.value || togglingId.value) return
  togglingId.value = deposit.id
  const completed = deposit.completedAt === null
  const percentBefore = challenge.value.progressPercent
  try {
    const data = await api<{ challenge: ChallengeDetail }>(
      `/api/challenges/${challenge.value.id}/deposits/${deposit.id}`,
      { method: 'PATCH', body: JSON.stringify({ completed }) }
    )
    challenge.value = data.challenge
    if (completed) {
      const percentAfter = data.challenge.progressPercent
      const milestone =
        [25, 50, 75, 100].find((mark) => percentBefore < mark && percentAfter >= mark) ?? null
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
    store.toast(
      completed
        ? `Guardei! Semana ${deposit.weekNumber}: ${formatCents(deposit.amountCents)} guardados.`
        : `Semana ${deposit.weekNumber} desmarcada.`
    )
  } catch (error) {
    store.toast(error instanceof Error ? error.message : 'Não foi possível atualizar.', true)
  } finally {
    togglingId.value = null
  }
}

async function remove() {
  if (!challenge.value) return
  deleting.value = true
  try {
    await api(`/api/challenges/${challenge.value.id}`, { method: 'DELETE' })
    store.toast('Desafio excluído.')
    await router.replace('/desafios')
  } catch (error) {
    store.toast(error instanceof Error ? error.message : 'Não foi possível excluir.', true)
    deleting.value = false
    confirmingDelete.value = false
  }
}
</script>

<template>
  <main class="page">
    <section v-if="loading" aria-hidden="true">
      <div class="skeleton" style="height: 2.5rem; max-width: 22rem; margin-bottom: 1.25rem" />
      <div class="skeleton" style="height: 10.5rem; margin-bottom: 1.25rem" />
      <div class="skeleton" style="height: 16rem" />
    </section>

    <template v-else-if="challenge">
      <div class="page-head">
        <div>
          <h1 class="page-title" style="overflow-wrap: anywhere">{{ challenge.name }}</h1>
          <p class="page-subtitle">
            52 semanas · depósito toda
            {{ WEEKDAY_LABELS[challenge.depositWeekday].toLowerCase() }} · início em
            {{ formatDateBr(challenge.startDate) }}
          </p>
        </div>
        <div class="head-actions">
          <RouterLink to="/desafios" class="btn btn-outline">Voltar</RouterLink>
          <RouterLink :to="`/desafios/${challenge.id}/editar`" class="btn btn-outline">
            Editar
          </RouterLink>
          <button type="button" class="btn btn-danger" @click="confirmingDelete = true">
            Excluir
          </button>
        </div>
      </div>

      <section class="card card-pad hero-card rise" style="margin-bottom: 1rem">
        <p class="hero-label">Já guardado</p>
        <p class="hero-value"><AnimatedMoney :cents="challenge.savedCents" /></p>
        <p class="hero-sub">
          {{ challenge.completedCount }} de 52 depósitos · {{ percentLabel }} da meta de
          {{ formatCents(challenge.totalCents) }}
        </p>
        <ProgressBar :percent="challenge.progressPercent" large />
      </section>

      <div class="summary-grid">
        <section class="card card-pad">
          <p class="summary-label">Falta guardar</p>
          <p class="summary-value"><AnimatedMoney :cents="challenge.remainingCents" /></p>
          <p class="text-sm text-slate-500" style="margin: .25rem 0 0">
            Meta de {{ formatCents(challenge.totalCents) }}
          </p>
        </section>
        <section class="card card-pad">
          <p class="summary-label">Próximo depósito</p>
          <template v-if="challenge.nextDeposit">
            <p class="summary-value">{{ formatCents(challenge.nextDeposit.amountCents) }}</p>
            <p class="text-sm text-slate-500" style="margin: .25rem 0 0">
              Semana {{ challenge.nextDeposit.weekNumber }} ·
              {{ formatDateBr(challenge.nextDeposit.dueDate) }}
            </p>
          </template>
          <template v-else>
            <p class="summary-value">Concluído</p>
            <p class="text-sm text-slate-500" style="margin: .25rem 0 0">
              Todas as 52 semanas guardadas. Parabéns!
            </p>
          </template>
        </section>
      </div>

      <section class="card card-pad rise" style="margin-bottom: 1.25rem">
        <h2 class="font-semibold" style="margin: 0 0 .25rem">Suas 52 semanas</h2>
        <p class="text-sm text-slate-500" style="margin: 0 0 1rem">
          Toque numa semana para marcar ou desmarcar o depósito dela.
        </p>
        <div class="week-grid">
          <button
            v-for="(deposit, index) in challenge.deposits"
            :key="deposit.id"
            type="button"
            class="week-cell"
            :class="{
              done: deposit.completedAt !== null,
              next: challenge.nextDeposit?.id === deposit.id
            }"
            :style="{ animationDelay: `${Math.min(index * 14, 650)}ms` }"
            :disabled="togglingId === deposit.id"
            :title="`Semana ${deposit.weekNumber} · ${formatCents(deposit.amountCents)} · ${formatDateBr(deposit.dueDate)}`"
            :aria-label="`Semana ${deposit.weekNumber}, ${formatCents(deposit.amountCents)}${deposit.completedAt !== null ? ', guardado' : ''}`"
            :aria-pressed="deposit.completedAt !== null"
            @click="toggle(deposit)"
          >
            {{ deposit.completedAt !== null ? '✓' : deposit.weekNumber }}
          </button>
        </div>
      </section>

      <section class="card card-pad">
        <h2 class="font-semibold" style="margin: 0 0 .5rem">Depósitos</h2>
        <div
          v-for="deposit in challenge.deposits"
          :key="deposit.id"
          class="deposit-row"
          :class="{
            'deposit-done': deposit.completedAt !== null,
            'just-done': justDoneId === deposit.id
          }"
        >
          <div class="deposit-main">
            <p class="deposit-title">
              Semana {{ deposit.weekNumber }} · {{ formatCents(deposit.amountCents) }}
            </p>
            <p class="deposit-sub">
              {{ formatDateBr(deposit.dueDate) }}
              <template v-if="deposit.completedAt !== null"> · guardado</template>
            </p>
          </div>
          <span
            v-if="deposit.completedAt !== null"
            class="badge"
            :class="{ 'badge-pop': justDoneId === deposit.id }"
          >
            Guardado
          </span>
          <button
            type="button"
            class="btn"
            :class="deposit.completedAt === null ? 'btn-primary' : 'btn-outline'"
            :disabled="togglingId === deposit.id"
            @click="toggle(deposit)"
          >
            {{
              togglingId === deposit.id
                ? 'Salvando...'
                : deposit.completedAt === null
                  ? 'Guardei!'
                  : 'Desmarcar'
            }}
          </button>
        </div>
      </section>

      <Celebration
        v-if="celebration"
        :amount-cents="celebration.amountCents"
        :week-number="celebration.weekNumber"
        :milestone="celebration.milestone"
      />

      <ConfirmModal
        v-if="confirmingDelete"
        title="Excluir desafio"
        :message="`Excluir “${challenge.name}” e todos os depósitos dele? Essa ação não pode ser desfeita.`"
        confirm-label="Excluir desafio"
        :busy="deleting"
        @cancel="confirmingDelete = false"
        @confirm="remove"
      />
    </template>
  </main>
</template>
