<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { api, ApiError } from '../api'
import { useAppStore } from '../stores/app'
import { focusFirstInvalid, validEmail } from '../utils'
import type { PublicUser } from '../../shared/types'
import Field from '../components/Field.vue'
import Stepper from '../components/Stepper.vue'
import PiggyBank from '../components/PiggyBank.vue'

const router = useRouter()
const store = useAppStore()
const steps = ['Seus dados', 'Senha', 'Revisão']
const step = ref(0)
const stepDirection = ref<'step-next' | 'step-prev'>('step-next')
watch(step, (value, previous) => {
  stepDirection.value = value >= previous ? 'step-next' : 'step-prev'
})
const form = reactive({ name: '', email: '', password: '', passwordConfirmation: '' })
const errors = reactive<Record<string, string>>({})
const busy = ref(false)

function validateStep(index: number): boolean {
  for (const key of Object.keys(errors)) delete errors[key]
  if (index === 0) {
    if (form.name.trim().length < 2) errors.name = 'Informe seu nome.'
    if (!validEmail(form.email)) errors.email = 'Informe um e-mail válido.'
  }
  if (index === 1) {
    if (form.password.length < 8) errors.password = 'A senha deve ter pelo menos 8 caracteres.'
    if (form.passwordConfirmation !== form.password) {
      errors.passwordConfirmation = 'As senhas não conferem.'
    }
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
    const data = await api<{ user: PublicUser }>('/api/setup', {
      method: 'POST',
      body: JSON.stringify(form)
    })
    store.setSession(data.user)
    store.toast('Conta criada. Bem-vindo ao Guardei!')
    await router.replace('/desafios')
  } catch (error) {
    if (error instanceof ApiError && Object.keys(error.fields).length) {
      Object.assign(errors, error.fields)
      step.value = errors.password || errors.passwordConfirmation ? 1 : 0
      focusFirstInvalid()
    } else {
      store.toast(error instanceof Error ? error.message : 'Não foi possível concluir.', true)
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
        <h1 class="page-title">Configurar o Guardei</h1>
        <p class="page-subtitle">
          Esta é a sua instância. Crie o primeiro usuário para começar a guardar.
        </p>
      </div>
    </div>

    <section class="card card-pad">
      <Stepper :steps="steps" :current="step" @select="goTo" />

      <form @submit.prevent="step === steps.length - 1 ? submit() : next()">
        <div class="step-stage">
          <Transition :name="stepDirection" mode="out-in">
            <div :key="step">
        <div v-if="step === 0" class="form-grid">
          <Field label="Nome" span="span-6" :error="errors.name">
            <input
              v-model="form.name"
              class="input"
              type="text"
              maxlength="120"
              autocomplete="name"
              :aria-invalid="Boolean(errors.name)"
              @input="delete errors.name"
            />
          </Field>
          <Field label="E-mail" span="span-6" :error="errors.email">
            <input
              v-model="form.email"
              class="input"
              type="email"
              maxlength="160"
              autocomplete="email"
              :aria-invalid="Boolean(errors.email)"
              @input="delete errors.email"
            />
          </Field>
        </div>

        <div v-else-if="step === 1" class="form-grid">
          <Field label="Senha" span="span-6" :error="errors.password">
            <input
              v-model="form.password"
              class="input"
              type="password"
              maxlength="128"
              autocomplete="new-password"
              :aria-invalid="Boolean(errors.password)"
              @input="delete errors.password"
            />
            <p class="text-sm text-slate-500" style="margin: .375rem 0 0">
              Pelo menos 8 caracteres. Uma frase longa é uma ótima senha.
            </p>
          </Field>
          <Field label="Confirme a senha" span="span-6" :error="errors.passwordConfirmation">
            <input
              v-model="form.passwordConfirmation"
              class="input"
              type="password"
              maxlength="128"
              autocomplete="new-password"
              :aria-invalid="Boolean(errors.passwordConfirmation)"
              @input="delete errors.passwordConfirmation"
            />
          </Field>
        </div>

        <dl v-else class="review-list">
          <div class="review-row">
            <dt>Nome</dt>
            <dd>{{ form.name }}</dd>
          </div>
          <div class="review-row">
            <dt>E-mail</dt>
            <dd>{{ form.email }}</dd>
          </div>
          <div class="review-row">
            <dt>Senha</dt>
            <dd>Definida</dd>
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
              {{ busy ? 'Criando...' : 'Criar conta e entrar' }}
            </button>
          </div>
        </div>
      </form>
    </section>
  </main>
</template>
