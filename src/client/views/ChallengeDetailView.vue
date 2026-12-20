<script setup lang="ts">
// Detalhe do desafio igual ao do Controle Financeiro Pessoal:
// "Todos os desafios", cartão de cabeçalho com progresso; 52 semanas
// agrupadas por mês com composição em cédulas e "atrasado";
// caixinhas em grade de notas com ocultar as depositadas. Ao
// confirmar o depósito, só o toast padrão de baixo (o Jorge pediu
// para remover o cartão de celebração do centro da tela).
// Seleção direta (sugestão do Jorge): sem botão "Selecionar" nem
// modo separado — tocar numa semana/caixinha pendente já seleciona
// e faz a barra fixa de baixo aparecer (quantidade, total,
// Cancelar, Depositar); tocar em outras soma à seleção, tocar de
// novo deseleciona. Depositar abre o modal, para 1 ou vários.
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
import { DIFFICULTY_LABELS } from '../../shared/challenge'
import { ArrowLeft, Check, Pencil } from 'lucide-vue-next'

const route = useRoute()
const router = useRouter()
const store = useAppStore()
const challenge = ref<ChallengeDetail | null>(null)
const loading = ref(true)
const depositTargets = ref<ChallengeDeposit[] | null>(null)
const undoTarget = ref<ChallengeDeposit | null>(null)
const editing = ref(route.name === 'challenge-edit')
const justDoneIds = ref<string[]>([])
let justDoneTimer: ReturnType<typeof setTimeout> | undefined
const today = todayIso()

// --- Seleção direta: a seleção existe enquanto houver item marcado ---
const selectedIds = ref<string[]>([])
const hasSelection = computed(() => selectedIds.value.length > 0)
// Set para consulta O(1) por item: includes() em cada uma das 200
// caixinhas a cada toque era parte do delay percebido no celular.
const selectedSet = computed(() => new Set(selectedIds.value))
const justDoneSet = computed(() => new Set(justDoneIds.value))

const pendingDeposits = computed(
  () => challenge.value?.deposits.filter((d) => d.completedAt === null) ?? []
)
// "Selecionar todas" pega só as pendentes visíveis: nas caixinhas com
// "Ocultar as já depositadas" ligado, as depositadas já estão fora da
// tela e as pendentes são todas as visíveis; nas 52 semanas, todas.
const visiblePending = computed(() => pendingDeposits.value)
const selectedDeposits = computed(() =>
  (challenge.value?.deposits ?? []).filter((d) => selectedSet.value.has(d.id))
)
const selectedTotalCents = computed(() =>
  selectedDeposits.value.reduce((sum, d) => sum + d.amountCents, 0)
)
const allVisibleSelected = computed(
  () =>
    visiblePending.value.length > 0 &&
    visiblePending.value.every((d) => selectedSet.value.has(d.id))
)

function toggleSelect(deposit: ChallengeDeposit) {
  if (deposit.completedAt !== null) return
  selectedIds.value = selectedIds.value.includes(deposit.id)
    ? selectedIds.value.filter((id) => id !== deposit.id)
    : [...selectedIds.value, deposit.id]
}
function selectAllVisible() {
  selectedIds.value = visiblePending.value.map((d) => d.id)
}
function clearSelection() {
  selectedIds.value = []
}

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

// Aplica o desafio vindo do servidor reaproveitando os objetos de
// depósito já na tela (identidade estável): só os itens que mudaram
// re-renderizam, em vez da grade inteira com as 200 notas.
function applyServerChallenge(updated: ChallengeDetail) {
  const current = challenge.value
  if (!current || current.id !== updated.id) {
    challenge.value = updated
    return
  }
  const byId = new Map(current.deposits.map((d) => [d.id, d]))
  const deposits = updated.deposits.map((fresh) => {
    const existing = byId.get(fresh.id)
    if (!existing) return fresh
    Object.assign(existing, fresh)
    return existing
  })
  Object.assign(current, updated, { deposits })
}

let hideSeq = 0
function onToggleHide(hide: boolean) {
  if (!challenge.value) return
  // Otimista: o filtro aplica na tela na hora (só CSS) e a
  // persistência vai em segundo plano, sem refetch do desafio
  // inteiro — esperar a rede era o delay que o Jorge sentiu.
  const seq = ++hideSeq
  const previous = challenge.value.hideCompleted
  challenge.value.hideCompleted = hide
  api(`/api/challenges/${challenge.value.id}/preferences`, {
    method: 'PATCH',
    body: JSON.stringify({ hideCompleted: hide })
  }).catch((error) => {
    if (seq !== hideSeq || !challenge.value) return
    challenge.value.hideCompleted = previous
    store.toast(
      error instanceof Error ? error.message : 'Não foi possível salvar a preferência.',
      true
    )
  })
}

function onDepositDone(updated: ChallengeDetail) {
  const targets = depositTargets.value ?? []
  applyServerChallenge(updated)
  depositTargets.value = null
  clearSelection()
  // Sem cartão de celebração: o toast de baixo (DepositModal) é a única
  // notificação; aqui só o preenchimento suave das semanas/caixinhas.
  if (targets.length > 0) {
    justDoneIds.value = targets.map((d) => d.id)
    clearTimeout(justDoneTimer)
    justDoneTimer = setTimeout(() => {
      justDoneIds.value = []
    }, 900)
  }
}

// Desmarcar (desfazer depósito feito) pede confirmação primeiro:
// o Jorge clicava e desfazia direto, sem nenhuma confirmação.
function onUndoRequest(deposit: ChallengeDeposit) {
  undoTarget.value = deposit
}

async function confirmUndo() {
  const deposit = undoTarget.value
  if (!challenge.value || !deposit) return
  undoTarget.value = null
  // Otimista: volta a pendente na hora, progresso/total atualizam;
  // a API confirma em seguida, sem refetch do desafio inteiro.
  const previousCompletedAt = deposit.completedAt
  deposit.completedAt = null
  challenge.value.completedCount -= 1
  challenge.value.savedCents -= deposit.amountCents
  try {
    await api(`/api/challenges/${challenge.value.id}/deposits/${deposit.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ completed: false })
    })
    store.toast('Depósito desfeito.')
  } catch (error) {
    deposit.completedAt = previousCompletedAt
    if (challenge.value) {
      challenge.value.completedCount += 1
      challenge.value.savedCents += deposit.amountCents
    }
    store.toast(error instanceof Error ? error.message : 'Não foi possível desfazer.', true)
  }
}

function closeEdit() {
  editing.value = false
  if (route.name === 'challenge-edit' && challenge.value) {
    void router.replace(`/desafios/${challenge.value.id}`)
  }
}

function onEditDone(updated: ChallengeDetail) {
  applyServerChallenge(updated)
  clearSelection()
  closeEdit()
}

async function onDeleted() {
  editing.value = false
  await router.replace('/desafios')
}
</script>

<template>
  <main class="page" :style="hasSelection ? { paddingBottom: '8rem' } : undefined">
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
        <ArrowLeft :size="16" aria-hidden="true" />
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
            <button
              type="button"
              class="btn-ghost-outline"
              @click="editing = true"
            >
              <span class="inline-flex items-center gap-1.5">
                <Pencil :size="14" aria-hidden="true" />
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
        <div
          v-if="hasSelection"
          class="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-[var(--border)] pt-3"
        >
          <span class="text-sm text-[var(--dim)]">
            Toque em outras {{ challenge.type === 'weeks52' ? 'semanas' : 'caixinhas' }} para
            selecionar mais
          </span>
          <span class="ml-auto flex flex-wrap items-center gap-1">
            <button
              type="button"
              class="min-h-11 rounded-md px-2 text-sm font-medium text-[var(--accent)] disabled:opacity-50"
              :disabled="allVisibleSelected"
              @click="selectAllVisible"
            >
              Selecionar todas as pendentes
            </button>
            <button
              type="button"
              class="min-h-11 rounded-md px-2 text-sm font-medium text-[var(--dim)]"
              @click="clearSelection"
            >
              Limpar
            </button>
          </span>
        </div>
      </section>

      <BoxesDetail
        v-if="challenge.type === 'boxes'"
        :challenge="challenge"
        :just-done-ids="justDoneSet"
        :selected-ids="selectedSet"
        @undo="onUndoRequest"
        @toggle-hide="onToggleHide"
        @toggle-select="toggleSelect"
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
          <template v-for="deposit in group.deposits" :key="deposit.id">
            <!-- Semana pendente inteira é o botão de selecionar/deselecionar. -->
            <button
              v-if="deposit.completedAt === null"
              type="button"
              class="week-card min-h-11 rounded-lg border p-2 text-left"
              :aria-pressed="selectedSet.has(deposit.id)"
              :aria-label="`${selectedSet.has(deposit.id) ? 'Desmarcar' : 'Selecionar'} semana ${deposit.position} de ${formatCents(deposit.amountCents)}`"
              :style="
                selectedSet.has(deposit.id)
                  ? {
                      borderColor: 'var(--accent)',
                      borderWidth: '2px',
                      background: 'var(--accent-soft)'
                    }
                  : { borderColor: 'var(--border)' }
              "
              @click="toggleSelect(deposit)"
            >
              <span class="flex items-center justify-between gap-1">
                <span class="text-[11px] font-medium text-[var(--dim)]">
                  Sem. {{ deposit.position }}
                </span>
                <span
                  class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2"
                  :style="
                    selectedSet.has(deposit.id)
                      ? { background: 'var(--accent)', borderColor: 'var(--accent)', color: '#fff' }
                      : { borderColor: 'var(--dim)', color: 'transparent' }
                  "
                  aria-hidden="true"
                >
                  <Check :size="12" :stroke-width="3" aria-hidden="true" />
                </span>
              </span>
              <span class="tnum block text-sm font-semibold text-[var(--text)]">
                {{ formatCents(deposit.amountCents) }}
              </span>
              <NoteGroup :cents="deposit.amountCents" static />
              <span
                class="mt-1 block text-[10px]"
                :style="{ color: isLate(deposit) ? 'var(--warn)' : 'var(--dim)' }"
              >
                {{ formatDateBr(deposit.dueDate ?? '').slice(0, 5) }}{{ isLate(deposit) ? ' · atrasado' : '' }}
              </span>
            </button>
            <div
              v-else
              class="week-card rounded-lg border border-[var(--border)] p-2"
              :class="{ 'just-done': justDoneSet.has(deposit.id) }"
              :style="
                deposit.completedAt !== null ? { background: 'var(--income-soft)' } : undefined
              "
            >
              <span class="flex items-center justify-between gap-1">
                <span class="text-[11px] font-medium text-[var(--dim)]">
                  Sem. {{ deposit.position }}
                </span>
                <Check v-if="deposit.completedAt !== null" :size="13" :stroke-width="2.5" aria-hidden="true" :style="{ color: 'var(--income)' }" />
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
                  type="button"
                  class="min-h-11 w-full text-center text-[11px] font-medium text-[var(--expense)]"
                  @click="onUndoRequest(deposit)"
                >
                  Desfazer
                </button>
              </span>
            </div>
          </template>
        </div>
      </section>

      <!-- Barra da seleção: fixa embaixo, acima da área segura, sem cobrir o conteúdo. -->
      <div
        v-if="hasSelection"
        class="selection-bar fixed right-3 bottom-3 left-3 z-40 mx-auto flex max-w-[72rem] items-center gap-2 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 shadow-lg sm:right-4 sm:bottom-4 sm:left-4"
        :style="{ paddingBottom: 'calc(0.5rem + env(safe-area-inset-bottom))' }"
        role="region"
        aria-label="Depósitos selecionados"
      >
        <p class="tnum min-w-0 flex-1 text-sm text-[var(--text)]" aria-live="polite">
          <strong>{{ selectedIds.length }}</strong>
          {{ selectedIds.length === 1 ? 'selecionado' : 'selecionados' }} ·
          <strong>{{ formatCents(selectedTotalCents) }}</strong>
        </p>
        <button type="button" class="btn-ghost-outline shrink-0" @click="clearSelection">
          Cancelar
        </button>
        <button
          type="button"
          class="btn-primary-cfp shrink-0"
          @click="depositTargets = selectedDeposits"
        >
          Depositar
        </button>
      </div>

      <Modal v-if="undoTarget" title="Desfazer depósito?" @close="undoTarget = null">
        <p class="text-sm text-[var(--text)]">
          {{
            challenge.type === 'weeks52'
              ? `A Semana ${undoTarget.position}`
              : `A Caixinha ${undoTarget.position}`
          }}
          · {{ formatCents(undoTarget.amountCents) }} voltará a ficar pendente.
        </p>
        <div class="mt-5 flex justify-end gap-2">
          <button type="button" class="btn-ghost-outline" @click="undoTarget = null">
            Cancelar
          </button>
          <button type="button" class="btn-danger-outline" @click="confirmUndo">
            Desfazer depósito
          </button>
        </div>
      </Modal>

      <DepositModal
        v-if="depositTargets && depositTargets.length > 0"
        :challenge="challenge"
        :deposits="depositTargets"
        @close="depositTargets = null"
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
    </div>
  </main>
</template>
