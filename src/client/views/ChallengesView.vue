<script setup lang="ts">
// Lista de desafios igual à aba "52 semanas" do Controle Financeiro
// Pessoal: cabeçalho título+subtítulo, aba com contador, linha de
// resumo, estado vazio explicativo e cards em grade com Editar/Abrir.
// Caixinhas e Rendimento (abas de lá) entram nas Partes 2 e 3.
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { api } from '../api'
import { useAppStore } from '../stores/app'
import { formatCents, formatDateBr } from '../utils'
import type { ChallengeDetail, ChallengeSummary } from '../../shared/types'
import Modal from '../components/Modal.vue'
import ChallengeForm from '../components/ChallengeForm.vue'
import ProgressBar from '../components/ProgressBar.vue'

const route = useRoute()
const router = useRouter()
const store = useAppStore()
const challenges = ref<ChallengeSummary[]>([])
const loading = ref(true)
const formModal = ref<{ mode: 'new' } | { mode: 'edit'; challenge: ChallengeSummary } | null>(
  route.name === 'challenge-new' ? { mode: 'new' } : null
)

const savedTotal = computed(() =>
  challenges.value.reduce((sum, challenge) => sum + challenge.savedCents, 0)
)

async function load() {
  try {
    const data = await api<{ challenges: ChallengeSummary[] }>('/api/challenges')
    challenges.value = data.challenges
  } catch (error) {
    store.toast(error instanceof Error ? error.message : 'Não foi possível carregar.', true)
  } finally {
    loading.value = false
  }
}
onMounted(load)

function closeForm() {
  formModal.value = null
  if (route.name === 'challenge-new') void router.replace('/desafios')
}

async function onFormDone(challenge: ChallengeDetail) {
  const wasNew = formModal.value?.mode === 'new'
  formModal.value = null
  if (wasNew) {
    await router.replace(`/desafios/${challenge.id}`)
    return
  }
  await load()
}

async function onDeleted() {
  formModal.value = null
  await load()
}
</script>

<template>
  <main class="page">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="min-w-0">
        <h1 class="font-display text-xl font-bold break-words text-[var(--text)]">Desafios</h1>
        <p class="mt-0.5 text-sm text-[var(--dim)]">
          Guarde dinheiro com o desafio das 52 semanas.
        </p>
      </div>
      <div class="flex shrink-0 flex-wrap items-center gap-2">
        <button type="button" class="btn-primary-cfp" @click="formModal = { mode: 'new' }">
          Novo desafio
        </button>
      </div>
    </div>

    <div
      role="tablist"
      aria-label="Tipos de desafio"
      class="mt-3 flex min-w-0 flex-wrap gap-x-1 border-b border-[var(--border)]"
    >
      <button
        type="button"
        role="tab"
        aria-selected="true"
        class="-mb-px min-h-11 border-b-2 px-2 py-2.5 text-sm font-semibold whitespace-nowrap sm:px-3"
        :style="{ borderColor: 'var(--accent)', color: 'var(--accent)' }"
      >
        52 semanas
        <span
          class="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 align-middle text-[11px] leading-none font-bold"
          :style="{ background: 'var(--accent-soft)', color: 'var(--accent)' }"
        >
          {{ challenges.length }}
        </span>
      </button>
    </div>

    <section v-if="loading" aria-hidden="true" class="mt-4 space-y-4">
      <div class="skeleton" style="height: 1.25rem; max-width: 16rem" />
      <div class="grid gap-3 lg:grid-cols-2">
        <div class="skeleton" style="height: 9rem" />
        <div class="skeleton" style="height: 9rem" />
      </div>
    </section>

    <div v-else class="mt-4 space-y-4">
      <p class="text-sm text-[var(--dim)]">
        {{
          challenges.length === 0
            ? 'Nenhum desafio de 52 semanas ainda'
            : `${challenges.length} ${challenges.length === 1 ? 'desafio' : 'desafios'} · ${formatCents(savedTotal)} guardados`
        }}
      </p>

      <div
        v-if="challenges.length === 0"
        class="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-4 py-10 text-center"
      >
        <svg
          class="mx-auto text-[var(--accent)]"
          width="32"
          height="32"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path
            d="M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5V20a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1v-1.4c.9.3 1.9.4 3 .4s2.1-.1 3-.4V20a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1v-4c1-.5 1.7-1 2-2h2a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1h-2c0-1.2-1.4-2-3-2z"
          />
          <path d="M2 9v1c0 1.1.9 2 2 2h1" />
          <path d="M16 11h.01" />
        </svg>
        <p class="mx-auto mt-3 max-w-md text-sm text-[var(--dim)]">
          No desafio das <strong>52 semanas</strong>, você guarda um valor que cresce toda semana:
          na semana 1 guarda o valor inicial, na semana 2 o dobro, e assim por diante até a
          semana 52.
        </p>
        <button
          type="button"
          class="btn-primary-cfp mt-4"
          @click="formModal = { mode: 'new' }"
        >
          Criar desafio de 52 semanas
        </button>
      </div>

      <ul v-else class="grid gap-3 lg:grid-cols-2">
        <li
          v-for="(challenge, index) in challenges"
          :key="challenge.id"
          class="rise rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4"
          :style="{ animationDelay: `${Math.min(index, 8) * 60}ms` }"
        >
          <div class="flex flex-wrap items-baseline justify-between gap-2">
            <p class="font-display min-w-0 font-semibold break-words text-[var(--text)]">
              {{ challenge.name }}
            </p>
            <span
              v-if="challenge.completedCount === 52"
              class="shrink-0 text-xs font-medium"
              :style="{ color: 'var(--income)' }"
            >
              Concluído
            </span>
          </div>
          <p class="mt-0.5 text-xs break-words text-[var(--dim)]">
            52 semanas · começa em {{ formatDateBr(challenge.startDate) }}
          </p>
          <div class="mt-3">
            <ProgressBar
              :saved-cents="challenge.savedCents"
              :total-cents="challenge.totalCents"
              :done-count="challenge.completedCount"
              :deposits-count="52"
            />
          </div>
          <div class="mt-3 flex items-center justify-between gap-2">
            <button
              type="button"
              class="text-sm font-medium text-[var(--accent)]"
              :aria-label="`Editar desafio ${challenge.name}`"
              @click="formModal = { mode: 'edit', challenge }"
            >
              Editar
            </button>
            <RouterLink :to="`/desafios/${challenge.id}`" class="btn-primary-cfp">Abrir</RouterLink>
          </div>
        </li>
      </ul>
    </div>

    <Modal
      v-if="formModal"
      :title="formModal.mode === 'edit' ? 'Editar desafio' : 'Novo desafio'"
      @close="closeForm"
    >
      <ChallengeForm
        :challenge="formModal.mode === 'edit' ? formModal.challenge : undefined"
        @done="onFormDone"
        @deleted="onDeleted"
        @close="closeForm"
      />
    </Modal>
  </main>
</template>
