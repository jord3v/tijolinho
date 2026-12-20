<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { api, ApiError } from '../api'
import { useAppStore } from '../stores/app'
import { focusFirstInvalid, validEmail } from '../utils'
import type { PublicUser } from '../../shared/types'
import Field from '../components/Field.vue'
import PiggyBank from '../components/PiggyBank.vue'

const router = useRouter()
const store = useAppStore()
const form = reactive({ email: '', password: '' })
const errors = reactive<Record<string, string>>({})
const busy = ref(false)

async function submit() {
  for (const key of Object.keys(errors)) delete errors[key]
  if (!validEmail(form.email)) errors.email = 'Informe um e-mail válido.'
  if (!form.password) errors.password = 'Informe a senha.'
  if (Object.keys(errors).length) return focusFirstInvalid()
  busy.value = true
  try {
    const data = await api<{ user: PublicUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(form)
    })
    store.setSession(data.user)
    await router.replace('/desafios')
  } catch (error) {
    if (error instanceof ApiError && error.setupRequired) {
      await store.bootstrap(true)
      await router.replace('/setup')
      return
    }
    if (error instanceof ApiError && Object.keys(error.fields).length) {
      Object.assign(errors, error.fields)
    } else {
      errors.password = error instanceof Error ? error.message : 'E-mail ou senha inválidos.'
    }
    focusFirstInvalid()
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <main class="auth-wrap">
    <span class="auth-coin" style="left: 6%; top: 12%; width: 3rem; height: 3rem; font-size: .8rem" aria-hidden="true">R$</span>
    <span class="auth-coin" style="right: 7%; top: 20%; width: 2.25rem; height: 2.25rem; font-size: .65rem; animation-delay: 1.2s" aria-hidden="true">R$</span>
    <span class="auth-coin" style="left: 10%; bottom: 14%; width: 2rem; height: 2rem; font-size: .6rem; animation-delay: 2.1s" aria-hidden="true">R$</span>
    <span class="auth-coin" style="right: 11%; bottom: 22%; width: 3.5rem; height: 3.5rem; font-size: .9rem; animation-delay: .6s" aria-hidden="true">R$</span>
    <section class="card card-pad auth-card rise">
      <div class="auth-hero">
        <PiggyBank :size="104" />
        <h1 class="page-title" style="margin: .25rem 0 0">Guardei</h1>
        <p class="text-sm" style="margin: .25rem 0 .75rem">
          Acesse sua instância para ver seus desafios.
        </p>
      </div>
      <form @submit.prevent="submit">
        <div class="grid gap-4">
          <Field label="E-mail" span="span-12" :error="errors.email">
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
          <Field label="Senha" span="span-12" :error="errors.password">
            <input
              v-model="form.password"
              class="input"
              type="password"
              maxlength="128"
              autocomplete="current-password"
              :aria-invalid="Boolean(errors.password)"
              @input="delete errors.password"
            />
          </Field>
        </div>
        <button type="submit" class="btn btn-primary w-full" style="margin-top: 1.25rem" :disabled="busy">
          {{ busy ? 'Acessando...' : 'Acessar' }}
        </button>
      </form>
    </section>
  </main>
</template>
