<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { api } from '../api'
import { useAppStore } from '../stores/app'
import { formatCents, formatDateBr, normalize } from '../utils'
import type { ChallengeSummary } from '../../shared/types'
import AnimatedMoney from '../components/AnimatedMoney.vue'
import PiggyBank from '../components/PiggyBank.vue'
import ProgressBar from '../components/ProgressBar.vue'

const store = useAppStore()
const challenges = ref<ChallengeSummary[]>([])
const search = ref('')
const loading = ref(true)

const filtered = computed(() => {
  const term = normalize(search.value.trim())
  if (!term) return challenges.value
  return challenges.value.filter((challenge) => normalize(challenge.name).includes(term))
})

const totalSaved = computed(() =>
  challenges.value.reduce((sum, challenge) => sum + challenge.savedCents, 0)
)
const totalGoal = computed(() =>
  challenges.value.reduce((sum, challenge) => sum + challenge.totalCents, 0)
)
const overallPercent = computed(() =>
  totalGoal.value > 0 ? (totalSaved.value / totalGoal.value) * 100 : 0
)

onMounted(async () => {
  try {
    const data = await api<{ challenges: ChallengeSummary[] }>('/api/challenges')
    challenges.value = data.challenges
  } catch (error) {
    store.toast(error instanceof Error ? error.message : 'Não foi possível carregar.', true)
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <main class="page">
    <div class="page-head">
      <div>
        <h1 class="page-title">Desafios</h1>
        <p class="page-subtitle">Guarde um pouco por semana e veja a meta chegar.</p>
      </div>
      <div class="head-actions">
        <RouterLink to="/desafios/novo" class="btn btn-primary">Novo desafio</RouterLink>
      </div>
    </div>

    <section v-if="loading" aria-hidden="true">
      <div class="skeleton" style="height: 10.5rem; margin-bottom: 1.25rem" />
      <div class="challenge-grid">
        <div class="skeleton" style="height: 9rem" />
        <div class="skeleton" style="height: 9rem" />
      </div>
    </section>

    <template v-else>
    <section class="card card-pad hero-card rise" style="margin-bottom: 1.25rem">
      <p class="hero-label">Já guardado no total</p>
      <p class="hero-value"><AnimatedMoney :cents="totalSaved" /></p>
      <p class="hero-sub">
        <template v-if="challenges.length">
          de {{ formatCents(totalGoal) }} em {{ challenges.length }}
          {{ challenges.length === 1 ? 'desafio' : 'desafios' }} ·
          {{ overallPercent.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) }}% da meta
        </template>
        <template v-else>Seu cofrinho está esperando o primeiro depósito.</template>
      </p>
      <ProgressBar v-if="challenges.length" :percent="overallPercent" large />
    </section>

    <div style="margin-bottom: 1.25rem">
      <div class="search-input">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        <input
          v-model="search"
          class="input"
          type="search"
          maxlength="80"
          placeholder="Buscar desafio"
          aria-label="Buscar desafio"
        />
      </div>
    </div>

    <section v-if="challenges.length === 0" class="card empty-state rise">
      <PiggyBank :size="150" />
      <p class="empty-title">Bora encher esse cofrinho?</p>
      <p class="empty-text">
        Você ainda não tem nenhum desafio. Crie o primeiro de 52 semanas e veja,
        depósito a depósito, a meta chegar.
      </p>
      <RouterLink to="/desafios/novo" class="btn btn-primary">Criar o primeiro desafio</RouterLink>
    </section>

    <section v-else-if="filtered.length === 0" class="card empty-state rise">
      <p style="margin: 0">Nenhum desafio encontrado para “{{ search }}”.</p>
    </section>

    <div v-else class="challenge-grid">
      <RouterLink
        v-for="(challenge, index) in filtered"
        :key="challenge.id"
        :to="`/desafios/${challenge.id}`"
        class="card card-pad challenge-card rise"
        :style="{ animationDelay: `${Math.min(index, 8) * 70}ms` }"
      >
        <div class="flex items-start justify-between gap-3">
          <h2 class="font-semibold" style="margin: 0; overflow-wrap: anywhere">
            {{ challenge.name }}
          </h2>
          <span class="badge">52 semanas</span>
        </div>
        <p class="text-sm text-slate-500" style="margin: .5rem 0 1rem">
          <AnimatedMoney :cents="challenge.savedCents" /> de
          {{ formatCents(challenge.totalCents) }} · {{ challenge.completedCount }} de 52
          depósitos
        </p>
        <ProgressBar :percent="challenge.progressPercent" />
        <p class="text-sm" style="margin: .75rem 0 0">
          <template v-if="challenge.nextDeposit">
            Próximo: semana {{ challenge.nextDeposit.weekNumber }},
            {{ formatCents(challenge.nextDeposit.amountCents) }} até
            {{ formatDateBr(challenge.nextDeposit.dueDate) }}
          </template>
          <template v-else>Desafio concluído. Parabéns!</template>
        </p>
      </RouterLink>
    </div>
    </template>
  </main>
</template>
