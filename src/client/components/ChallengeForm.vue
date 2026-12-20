<script setup lang="ts">
// Formulário do desafio de 52 semanas igual ao do Controle Financeiro
// Pessoal (modal, nome + valor da semana 1 + data inicial, prévia do
// total, trava depois do primeiro depósito, excluir dentro do editar).
// Adaptações do Guardei: sem conta do desafio (não há contas aqui),
// máscara de R$ e erro embaixo do campo, como no restante do app.
import { computed, reactive, ref } from 'vue'
import { api, ApiError } from '../api'
import { useAppStore } from '../stores/app'
import { centsToMask, focusFirstInvalid, formatCents, maskMoney, moneyToCents, todayIso } from '../utils'
import { parseDate } from '../../shared/challenge'
import type { ChallengeDetail, ChallengeSummary } from '../../shared/types'
import Modal from './Modal.vue'

const props = defineProps<{ challenge?: ChallengeSummary }>()
const emit = defineEmits<{
  done: [challenge: ChallengeDetail]
  deleted: []
  close: []
}>()
const store = useAppStore()

const editing = computed(() => props.challenge != null)
const locked = computed(() => editing.value && (props.challenge?.completedCount ?? 0) > 0)
const name = ref(props.challenge?.name ?? '')
const baseAmount = ref(
  props.challenge ? centsToMask(props.challenge.initialAmountCents) : ''
)
const startDate = ref(props.challenge?.startDate ?? todayIso())
const errors = reactive<Record<string, string>>({})
const pending = ref(false)
const confirmingDelete = ref(false)

const baseCents = computed(() => moneyToCents(baseAmount.value))
const previewTotal = computed(() =>
  baseCents.value > 0 ? (baseCents.value * 52 * 53) / 2 : null
)

function onAmountInput(event: Event) {
  const input = event.target as HTMLInputElement
  baseAmount.value = maskMoney(input.value)
  input.value = baseAmount.value
  delete errors.initialAmountCents
}

async function submit() {
  for (const key of Object.keys(errors)) delete errors[key]
  if (!name.value.trim()) errors.name = 'Informe o nome do desafio.'
  if (baseCents.value <= 0) {
    errors.initialAmountCents = 'Informe o valor do depósito da semana 1, maior que zero.'
  } else if (baseCents.value > 1_000_000) {
    errors.initialAmountCents = 'O valor da semana 1 pode ser de até R$ 10.000,00.'
  }
  const start = parseDate(startDate.value)
  if (!start) errors.startDate = 'Informe a data inicial do desafio.'
  if (Object.keys(errors).length) {
    focusFirstInvalid()
    return
  }

  pending.value = true
  try {
    // Igual ao Controle: o depósito cai sempre 7 dias depois do
    // anterior, a partir da data inicial. Travado (já há depósito),
    // só o nome muda: os demais valores vão como já estavam.
    const payload = locked.value
      ? {
          name: name.value.trim(),
          initialAmountCents: props.challenge!.initialAmountCents,
          startDate: props.challenge!.startDate,
          depositWeekday: props.challenge!.depositWeekday
        }
      : {
          name: name.value.trim(),
          initialAmountCents: baseCents.value,
          startDate: startDate.value,
          depositWeekday: start!.getUTCDay()
        }
    const data = editing.value
      ? await api<{ challenge: ChallengeDetail }>(`/api/challenges/${props.challenge!.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        })
      : await api<{ challenge: ChallengeDetail }>('/api/challenges', {
          method: 'POST',
          body: JSON.stringify(payload)
        })
    store.toast(
      editing.value
        ? `Desafio atualizado: ${name.value.trim()}.`
        : `Desafio criado: ${name.value.trim()}.`
    )
    emit('done', data.challenge)
  } catch (error) {
    if (error instanceof ApiError && Object.keys(error.fields).length) {
      Object.assign(errors, error.fields)
      focusFirstInvalid()
    } else {
      store.toast(error instanceof Error ? error.message : 'Não foi possível salvar.', true)
    }
  } finally {
    pending.value = false
  }
}

async function remove() {
  if (!props.challenge) return
  pending.value = true
  try {
    await api(`/api/challenges/${props.challenge.id}`, { method: 'DELETE' })
    store.toast('Desafio excluído.')
    emit('deleted')
  } catch (error) {
    store.toast(error instanceof Error ? error.message : 'Não foi possível excluir.', true)
  } finally {
    pending.value = false
    confirmingDelete.value = false
  }
}
</script>

<template>
  <form class="space-y-4" @submit.prevent="submit">
    <div>
      <label class="cfp-label" for="ch-name">Nome do desafio</label>
      <input
        id="ch-name"
        v-model="name"
        class="cfp-input"
        type="text"
        required
        maxlength="80"
        placeholder="Ex.: Reserva de emergência, Viagem…"
        :aria-invalid="Boolean(errors.name)"
        @input="delete errors.name"
      />
      <p v-if="errors.name" class="field-error">{{ errors.name }}</p>
    </div>

    <p
      v-if="locked"
      class="rounded-lg bg-[var(--warn-soft)] px-3 py-2 text-sm text-[var(--warn)]"
    >
      Já há depósitos feitos neste desafio — por aqui, só o nome pode mudar.
    </p>

    <div class="grid grid-cols-2 gap-3">
      <div>
        <label class="cfp-label" for="ch-base">Valor da semana 1 (R$)</label>
        <input
          id="ch-base"
          :value="baseAmount"
          class="cfp-input"
          type="text"
          inputmode="numeric"
          maxlength="13"
          placeholder="R$ 0,00"
          :disabled="locked"
          :aria-invalid="Boolean(errors.initialAmountCents)"
          @input="onAmountInput"
        />
        <p v-if="errors.initialAmountCents" class="field-error">
          {{ errors.initialAmountCents }}
        </p>
      </div>
      <div>
        <label class="cfp-label" for="ch-start">Data inicial</label>
        <input
          id="ch-start"
          v-model="startDate"
          class="cfp-input"
          type="date"
          maxlength="10"
          :disabled="locked"
          required
          :aria-invalid="Boolean(errors.startDate)"
          @input="delete errors.startDate"
        />
        <p v-if="errors.startDate" class="field-error">{{ errors.startDate }}</p>
      </div>
    </div>
    <p class="text-xs text-[var(--dim)]">
      Toda semana o valor sobe: semana 1 é o valor informado, semana 2 é o dobro, e assim por
      diante, sempre 7 dias depois da anterior.<template v-if="previewTotal != null">
        No fim, você terá guardado {{ formatCents(previewTotal) }}.</template
      >
    </p>

    <p v-if="!editing" class="text-xs text-[var(--dim)]">
      O dinheiro fica guardado no seu banco — o Guardei só registra cada depósito e incentiva
      você a continuar. Guardar não é despesa: o valor continua seu, só fica separado.
    </p>

    <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
      <button
        v-if="editing"
        type="button"
        class="btn-danger-outline"
        :disabled="pending"
        @click="confirmingDelete = true"
      >
        Excluir
      </button>
      <span v-else />
      <div class="flex gap-2">
        <button type="button" class="btn-ghost-outline" :disabled="pending" @click="emit('close')">
          Cancelar
        </button>
        <button type="submit" class="btn-primary-cfp" :disabled="pending">
          {{ editing ? 'Salvar alterações' : 'Criar desafio' }}
        </button>
      </div>
    </div>

    <Teleport to="body">
      <Modal v-if="confirmingDelete" title="Confirmar exclusão" @close="confirmingDelete = false">
        <p class="text-sm text-[var(--text)]">Excluir este desafio?</p>
        <p class="mt-2 text-xs text-[var(--dim)]">Esta ação não pode ser desfeita.</p>
        <div class="mt-5 flex justify-end gap-2">
          <button
            type="button"
            class="btn-ghost-outline"
            :disabled="pending"
            @click="confirmingDelete = false"
          >
            Cancelar
          </button>
          <button type="button" class="btn-danger-outline" :disabled="pending" @click="remove">
            {{ pending ? 'Excluindo…' : 'Confirmar exclusão' }}
          </button>
        </div>
      </Modal>
    </Teleport>
  </form>
</template>
