<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { api } from '../api'
import { useAppStore } from '../stores/app'
import { formatCents, formatDateBr, normalize } from '../utils'
import type { ChallengeSummary } from '../../shared/types'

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

    <div class="summary-grid">
      <section class="card card-pad">
        <p class="summary-label">Já guardado</p>
        <p class="summary-value">{{ loading ? '—' : formatCents(totalSaved) }}</p>
      </section>
      <section class="card card-pad">
        <p class="summary-label">Meta total</p>
        <p class="summary-value">{{ loading ? '—' : formatCents(totalGoal) }}</p>
      </section>
      <section class="card card-pad">
        <p class="summary-label">Desafios</p>
        <p class="summary-value">{{ loading ? '—' : challenges.length }}</p>
      </section>
    </div>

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

    <p v-if="loading" class="text-sm text-slate-500">Carregando...</p>

    <section v-else-if="challenges.length === 0" class="card empty-state">
      <p style="margin: 0 0 1rem">Você ainda não tem nenhum desafio.</p>
      <RouterLink to="/desafios/novo" class="btn btn-primary">Criar o primeiro desafio</RouterLink>
    </section>

    <section v-else-if="filtered.length === 0" class="card empty-state">
      <p style="margin: 0">Nenhum desafio encontrado para “{{ search }}”.</p>
    </section>

    <div v-else class="challenge-grid">
      <RouterLink
        v-for="challenge in filtered"
        :key="challenge.id"
        :to="`/desafios/${challenge.id}`"
        class="card card-pad challenge-card"
      >
        <div class="flex items-start justify-between gap-3">
          <h2 class="font-semibold" style="margin: 0; overflow-wrap: anywhere">
            {{ challenge.name }}
          </h2>
          <span class="badge">52 semanas</span>
        </div>
        <p class="text-sm text-slate-500" style="margin: .5rem 0 1rem">
          {{ formatCents(challenge.savedCents) }} de {{ formatCents(challenge.totalCents) }}
          · {{ challenge.completedCount }} de 52 depósitos
        </p>
        <div class="progress" aria-hidden="true">
          <div class="progress-bar" :style="{ width: `${challenge.progressPercent}%` }" />
        </div>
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
  </main>
</template>
