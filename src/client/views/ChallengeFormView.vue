<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { api, ApiError } from '../api'
import { useAppStore } from '../stores/app'
import {
  WEEKDAY_LABELS,
  centsToMask,
  focusFirstInvalid,
  formatCents,
  formatDateBr,
  maskMoney,
  moneyToCents,
  todayIso
} from '../utils'
import { firstDueDate, parseDate, weeks52Preview } from '../../shared/challenge'
import type { ChallengeDetail } from '../../shared/types'
import Field from '../components/Field.vue'
import Stepper from '../components/Stepper.vue'
import AnimatedMoney from '../components/AnimatedMoney.vue'

const route = useRoute()
const router = useRouter()
const store = useAppStore()
const challengeId = computed(() =>
  typeof route.params.id === 'string' ? route.params.id : null
)
const isEdit = computed(() => challengeId.value !== null)

const steps = ['Desafio', 'Agenda', 'Revisão']
const step = ref(0)
const stepDirection = ref<'step-next' | 'step-prev'>('step-next')
watch(step, (value, previous) => {
  stepDirection.value = value >= previous ? 'step-next' : 'step-prev'
})
const loading = ref(false)
const busy = ref(false)
const form = reactive({
  name: '',
  initialAmount: '',
  startDate: todayIso(),
  depositWeekday: new Date().getDay()
})
const errors = reactive<Record<string, string>>({})

const initialCents = computed(() => moneyToCents(form.initialAmount))
const preview = computed(() => weeks52Preview(initialCents.value))
const firstDepositDate = computed(() => {
  if (!parseDate(form.startDate)) return null
  return firstDueDate(form.startDate, form.depositWeekday)
})

onMounted(async () => {
  if (!challengeId.value) return
  loading.value = true
  try {
    const data = await api<{ challenge: ChallengeDetail }>(`/api/challenges/${challengeId.value}`)
    form.name = data.challenge.name
    form.initialAmount = centsToMask(data.challenge.initialAmountCents)
    form.startDate = data.challenge.startDate
    form.depositWeekday = data.challenge.depositWeekday
  } catch (error) {
    store.toast(error instanceof Error ? error.message : 'Desafio não encontrado.', true)
    await router.replace('/desafios')
  } finally {
    loading.value = false
  }
})

function onAmountInput(event: Event) {
  const input = event.target as HTMLInputElement
  form.initialAmount = maskMoney(input.value)
  input.value = form.initialAmount
  delete errors.initialAmountCents
}

function validateStep(index: number): boolean {
  for (const key of Object.keys(errors)) delete errors[key]
  if (index === 0) {
    if (form.name.trim().length < 2) errors.name = 'Dê um nome ao desafio.'
    if (initialCents.value < 1) errors.initialAmountCents = 'Informe um valor maior que zero.'
    if (initialCents.value > 1_000_000) {
      errors.initialAmountCents = 'O valor inicial pode ser de até R$ 10.000,00.'
    }
  }
  if (index === 1) {
    if (!parseDate(form.startDate)) errors.startDate = 'Informe uma data válida.'
  }
  if (Object.keys(errors).length) {
    focusFirstInvalid()
    return false
  }
  return true
}

function goTo(index: number) {
  if (index < step.value) {
    step.value = index
    return
  }
  for (let current = step.value; current < index; current++) {
    if (!validateStep(current)) {
      step.value = current
      return
    }
  }
  step.value = index
}

function next() {
  if (validateStep(step.value)) step.value = Math.min(step.value + 1, steps.length - 1)
}

async function submit() {
  if (!validateStep(0)) return (step.value = 0)
  if (!validateStep(1)) return (step.value = 1)
  busy.value = true
  try {
    const payload = {
      name: form.name.trim(),
      initialAmountCents: initialCents.value,
      startDate: form.startDate,
      depositWeekday: form.depositWeekday
    }
    const data = isEdit.value
      ? await api<{ challenge: ChallengeDetail }>(`/api/challenges/${challengeId.value}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        })
      : await api<{ challenge: ChallengeDetail }>('/api/challenges', {
          method: 'POST',
          body: JSON.stringify(payload)
        })
    store.toast(isEdit.value ? 'Desafio atualizado.' : 'Desafio criado. Bora guardar!')
    await router.replace(`/desafios/${data.challenge.id}`)
  } catch (error) {
    if (error instanceof ApiError && Object.keys(error.fields).length) {
      Object.assign(errors, error.fields)
      step.value = errors.startDate || errors.depositWeekday ? 1 : 0
      focusFirstInvalid()
    } else {
      store.toast(error instanceof Error ? error.message : 'Não foi possível salvar.', true)
    }
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <main class="page">
    <div class="page-head">
      <div>
        <h1 class="page-title">{{ isEdit ? 'Editar desafio' : 'Novo desafio de 52 semanas' }}</h1>
        <p class="page-subtitle">
          Na semana 1 você guarda o valor inicial; a cada semana, um valor inicial a mais.
        </p>
      </div>
      <div class="head-actions">
        <RouterLink to="/desafios" class="btn btn-outline">Voltar</RouterLink>
      </div>
    </div>

    <section v-if="loading" aria-hidden="true">
      <div class="skeleton" style="height: 18rem" />
    </section>

    <section v-else class="card card-pad">
      <Stepper :steps="steps" :current="step" @select="goTo" />

      <form @submit.prevent="step === steps.length - 1 ? submit() : next()">
        <div class="step-stage">
          <Transition :name="stepDirection" mode="out-in">
            <div :key="step">
        <div v-if="step === 0" class="form-grid">
          <Field label="Nome do desafio" span="span-8" :error="errors.name">
            <input
              v-model="form.name"
              class="input"
              type="text"
              maxlength="80"
              placeholder="Ex.: Reserva de emergência"
              :aria-invalid="Boolean(errors.name)"
              @input="delete errors.name"
            />
          </Field>
          <Field label="Valor inicial" span="span-4" :error="errors.initialAmountCents">
            <input
              :value="form.initialAmount"
              class="input"
              type="text"
              inputmode="numeric"
              maxlength="13"
              placeholder="R$ 0,00"
              :aria-invalid="Boolean(errors.initialAmountCents)"
              @input="onAmountInput"
            />
            <p class="text-sm text-slate-500" style="margin: .375rem 0 0">
              É o valor da semana 1. Na semana 52 serão 52 vezes esse valor.
            </p>
          </Field>
        </div>

        <div v-else-if="step === 1" class="form-grid">
          <Field label="Data de início" span="span-4" :error="errors.startDate">
            <input
              v-model="form.startDate"
              class="input"
              type="date"
              maxlength="10"
              :aria-invalid="Boolean(errors.startDate)"
              @input="delete errors.startDate"
            />
          </Field>
          <div class="span-8">
            <span class="label">Dia da semana do depósito</span>
            <div class="weekday-grid">
              <button
                v-for="(label, index) in WEEKDAY_LABELS"
                :key="label"
                type="button"
                class="option-card"
                :class="{ selected: form.depositWeekday === index }"
                :aria-pressed="form.depositWeekday === index"
                @click="form.depositWeekday = index"
              >
                <span>{{ label }}</span>
                <span v-if="form.depositWeekday === index" class="check" aria-hidden="true">✓</span>
              </button>
            </div>
            <p v-if="firstDepositDate" class="text-sm text-slate-500" style="margin: .75rem 0 0">
              Primeiro depósito em {{ formatDateBr(firstDepositDate) }}.
            </p>
          </div>
        </div>

        <dl v-else class="review-list">
          <div class="review-row">
            <dt>Desafio</dt>
            <dd>{{ form.name }}</dd>
          </div>
          <div class="review-row">
            <dt>Semana 1</dt>
            <dd><AnimatedMoney :cents="preview.firstWeekCents" /></dd>
          </div>
          <div class="review-row">
            <dt>Semana 52</dt>
            <dd><AnimatedMoney :cents="preview.lastWeekCents" /></dd>
          </div>
          <div class="review-row">
            <dt>Total ao final</dt>
            <dd><strong><AnimatedMoney :cents="preview.totalCents" :duration="1000" /></strong></dd>
          </div>
          <div class="review-row">
            <dt>Depósitos</dt>
            <dd>
              Toda {{ WEEKDAY_LABELS[form.depositWeekday].toLowerCase() }}, a partir de
              {{ firstDepositDate ? formatDateBr(firstDepositDate) : '—' }}
            </dd>
          </div>
          <div v-if="isEdit" class="review-row">
            <dt>Atenção</dt>
            <dd>As parcelas serão recalculadas, mas as semanas já guardadas continuam marcadas.</dd>
          </div>
        </dl>

            </div>
          </Transition>
        </div>

        <div class="form-actions">
          <button
            v-if="step > 0"
            type="button"
            class="btn btn-outline"
            :disabled="busy"
            @click="step--"
          >
            Voltar
          </button>
          <span v-else></span>
          <div class="right">
            <button v-if="step < steps.length - 1" type="submit" class="btn btn-primary">
              Avançar
            </button>
            <button v-else type="submit" class="btn btn-primary" :disabled="busy">
              {{ busy ? 'Salvando...' : isEdit ? 'Salvar desafio' : 'Criar desafio' }}
            </button>
          </div>
        </div>
      </form>
    </section>
  </main>
</template>
