<script setup lang="ts">
// Login profissional em dois painéis no desktop (apresentação +
// formulário) e empilhado no celular. Sem cadastro aberto: a
// instância é self-hosted e o primeiro usuário nasce no setup.
import { reactive, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { CloudUpload, Github, PiggyBank, ShieldCheck } from 'lucide-vue-next'
import { api, ApiError } from '../api'
import { useAppStore } from '../stores/app'
import { focusFirstInvalid, validEmail } from '../utils'
import { DEPLOY_URL, GITHUB_URL } from '../links'
import type { PublicUser } from '../../shared/types'
import Field from '../components/Field.vue'
import PasswordField from '../components/PasswordField.vue'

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
    await router.replace('/')
  } catch (error) {
    if (error instanceof ApiError && error.setupRequired) {
      await store.bootstrap(true)
      await router.replace('/setup')
      return
    }
    if (error instanceof ApiError && Object.keys(error.fields).length) {
      Object.assign(errors, error.fields)
    } else {
      // Erro genérico: nunca revela se o e-mail existe.
      errors.password = error instanceof Error ? error.message : 'E-mail ou senha inválidos.'
    }
    focusFirstInvalid()
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <main class="mx-auto w-full max-w-6xl px-4 py-8 md:px-6 lg:py-14">
    <div
      class="rise grid overflow-hidden rounded-2xl border border-[var(--border)] bg-white shadow-xl shadow-slate-900/5 lg:grid-cols-2"
    >
      <section
        class="border-b border-[var(--border)] p-6 sm:p-10 lg:border-r lg:border-b-0"
        style="background: var(--bg)"
        aria-label="Sobre o Guardei"
      >
        <RouterLink
          to="/sobre"
          class="inline-flex items-center gap-2 text-xl font-bold text-slate-900 no-underline"
        >
          <PiggyBank :size="28" class="text-[var(--accent)]" aria-hidden="true" />
          Guardei
        </RouterLink>
        <h1 class="font-display mt-6 text-3xl leading-tight font-bold text-slate-900">
          Guarde um pouco de cada vez, sem perder o ritmo.
        </h1>
        <p class="mt-3 max-w-md leading-relaxed text-[var(--dim)]">
          Desafios de 52 semanas e caixinhas com as notas reais do real. O dinheiro fica no seu
          banco; aqui você registra cada depósito e acompanha o progresso.
        </p>
        <ul class="mt-6 space-y-2.5 text-sm text-[var(--dim)]">
          <li class="flex items-center gap-2">
            <ShieldCheck :size="16" class="shrink-0 text-[var(--accent)]" aria-hidden="true" />
            Sua instância, seus dados: nada sai da sua conta.
          </li>
          <li class="flex items-center gap-2">
            <ShieldCheck :size="16" class="shrink-0 text-[var(--accent)]" aria-hidden="true" />
            Medalhas de economia para manter a constância.
          </li>
        </ul>
        <div class="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold">
          <RouterLink to="/sobre" class="text-[var(--accent)] no-underline hover:underline">
            Conhecer o Guardei
          </RouterLink>
          <a
            :href="DEPLOY_URL"
            target="_blank"
            rel="noopener"
            class="inline-flex items-center gap-1.5 text-[var(--accent)] no-underline hover:underline"
          >
            <CloudUpload :size="16" aria-hidden="true" />
            Hospedar a minha instância
          </a>
          <a
            :href="GITHUB_URL"
            target="_blank"
            rel="noopener"
            class="inline-flex items-center gap-1.5 text-slate-600 no-underline hover:text-slate-900"
          >
            <Github :size="16" aria-hidden="true" />
            GitHub
          </a>
        </div>
      </section>

      <section class="p-6 sm:p-10" aria-label="Entrar">
        <h2 class="font-display text-2xl font-bold text-slate-900">Entrar</h2>
        <p class="mt-1 text-sm text-[var(--dim)]">
          Acesse a sua instância para ver seus desafios.
        </p>
        <form class="mt-6" @submit.prevent="submit" novalidate>
          <div class="grid gap-4">
            <Field label="E-mail" span="span-12" :error="errors.email">
              <input
                v-model="form.email"
                class="cfp-input"
                type="email"
                maxlength="160"
                autocomplete="email"
                placeholder="voce@exemplo.com"
                :aria-invalid="Boolean(errors.email)"
                @input="delete errors.email"
              />
            </Field>
            <Field label="Senha" span="span-12" :error="errors.password">
              <PasswordField
                id="login-password"
                v-model="form.password"
                autocomplete="current-password"
                placeholder="Sua senha"
                :invalid="Boolean(errors.password)"
                @input="delete errors.password"
              />
            </Field>
          </div>
          <button
            type="submit"
            class="btn-primary-cfp mt-6 min-h-12 w-full text-base"
            :disabled="busy"
          >
            {{ busy ? 'Entrando…' : 'Entrar' }}
          </button>
        </form>
        <p class="mt-6 border-t border-[var(--border)] pt-5 text-sm text-[var(--dim)]">
          Ainda não tem a sua instância?
          <a
            :href="DEPLOY_URL"
            target="_blank"
            rel="noopener"
            class="font-semibold text-[var(--accent)] no-underline hover:underline"
          >
            Faça o deploy na sua conta Cloudflare
          </a>
          e crie seu usuário no primeiro acesso.
        </p>
      </section>
    </div>
  </main>
</template>
