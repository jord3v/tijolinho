<script setup lang="ts">
// Modal "Fazer depósito" igual ao do Controle Financeiro Pessoal,
// sem a conta de origem (no Guardei não há contas: o dinheiro fica
// no banco da pessoa e aqui só se registra). A data do depósito é
// informada, como lá, e vai para a API como data de conclusão.
import { ref } from 'vue'
import { api } from '../api'
import { useAppStore } from '../stores/app'
import { formatCents, todayIso } from '../utils'
import { parseDate } from '../../shared/challenge'
import type { ChallengeDeposit, ChallengeDetail } from '../../shared/types'
import Modal from './Modal.vue'
import NoteGroup from './NoteGroup.vue'

const props = defineProps<{ challenge: ChallengeDetail; deposit: ChallengeDeposit }>()
const emit = defineEmits<{ close: []; done: [challenge: ChallengeDetail] }>()
const store = useAppStore()

const date = ref(todayIso())
const error = ref<string | null>(null)
const pending = ref(false)

async function submit() {
  error.value = null
  if (!date.value || !parseDate(date.value)) {
    error.value = 'Informe a data do depósito.'
    return
  }
  pending.value = true
  try {
    const data = await api<{ challenge: ChallengeDetail }>(
      `/api/challenges/${props.challenge.id}/deposits/${props.deposit.id}`,
      { method: 'PATCH', body: JSON.stringify({ completed: true, completedDate: date.value }) }
    )
    store.toast(
      `Depósito de ${formatCents(props.deposit.amountCents)} feito no desafio ${props.challenge.name}.`
    )
    emit('done', data.challenge)
  } catch (err) {
    error.value = err instanceof Error ? err.message : 'Não foi possível concluir. Tente novamente.'
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <Modal title="Fazer depósito" @close="emit('close')">
    <form class="space-y-4" @submit.prevent="submit">
      <p class="text-sm text-[var(--dim)]">
        {{ challenge.type === 'weeks52' ? `Semana ${deposit.position}` : `Caixinha ${deposit.position}` }} ·
        <strong class="tnum text-[var(--text)]">{{ formatCents(deposit.amountCents) }}</strong>
      </p>
      <div v-if="challenge.type === 'weeks52'">
        <p class="mb-1 text-xs font-medium text-[var(--dim)]">
          Composição das cédulas para depósito
        </p>
        <NoteGroup :cents="deposit.amountCents" />
      </div>
      <p class="text-sm text-[var(--dim)]">
        O valor fica guardado no seu banco; aqui você só registra que guardou. É dinheiro
        guardado, não uma despesa.
      </p>
      <div>
        <label class="cfp-label" for="dep-date">Data do depósito</label>
        <input
          id="dep-date"
          v-model="date"
          class="cfp-input"
          type="date"
          maxlength="10"
          required
          :aria-invalid="Boolean(error)"
        />
        <p v-if="error" class="field-error">{{ error }}</p>
      </div>
      <div class="flex justify-end gap-2 pt-1">
        <button type="button" class="btn-ghost-outline" :disabled="pending" @click="emit('close')">
          Cancelar
        </button>
        <button type="submit" class="btn-primary-cfp" :disabled="pending">
          {{ pending ? 'Confirmando…' : 'Confirmar depósito' }}
        </button>
      </div>
    </form>
  </Modal>
</template>
