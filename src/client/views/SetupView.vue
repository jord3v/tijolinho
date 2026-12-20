<script setup lang="ts">
// Setup inicial profissional da instância nova (zero usuários):
// boas-vindas, dados, senha e revisão, no mesmo padrão visual do
// login. Ao concluir, entra logado e o setup fecha — na rota e na
// API, como já era. Sem cadastro aberto depois disso.
import { computed, reactive, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { Check, PiggyBank, ShieldCheck } from 'lucide-vue-next'
import { api, ApiError } from '../api'
import { useAppStore } from '../stores/app'
import { focusFirstInvalid, validEmail } from '../utils'
import type { PublicUser } from '../../shared/types'
import Field from '../components/Field.vue'
import PasswordField from '../components/PasswordField.vue'
import Stepper from '../components/Stepper.vue'

const router = useRouter()
const store = useAppStore()
const steps = ['Boas-vindas', 'Seus dados', 'Senha', 'Revisão']
const step = ref(0)
const stepDirection = ref<'step-next' | 'step-prev'>('step-next')
watch(step, (value, previous) => {
  stepDirection.value = value >= previous ? 'step-next' : 'step-prev'
})
const form = reactive({ name: '', email: '', password: '', passwordConfirmation: '' })
const errors = reactive<Record<string, string>>({})
const busy = ref(false)

// Força apenas como orientação visual; a regra continua sendo o
// mínimo de 8 caracteres validado também no servidor.
const passwordStrength = computed(() => {
  const password = form.password
  if (!password) return { score: 0, label: '' }
  let score = 0
  if (password.length >= 8) score += 1
  if (password.length >= 12) score += 1
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1
  if (/\d/.test(password)) score += 1
  if (/[^A-Za-z0-9]/.test(password)) score += 1
  const labels = ['Muito curta', 'Fraca', 'Razoável', 'Boa', 'Forte', 'Excelente']
  return { score, label: labels[score] }
})

function validateStep(index: number): boolean {
  for (const key of Object.keys(errors)) delete errors[key]
  if (index === 1) {
    if (form.name.trim().length < 2) errors.name = 'Informe seu nome.'
    if (!validEmail(form.email)) errors.email = 'Informe um e-mail válido.'
  }
  if (index === 2) {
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
  if (!validateStep(1)) return (step.value = 1)
  if (!validateStep(2)) return (step.value = 2)
  busy.value = true
  try {
    const data = await api<{ user: PublicUser }>('/api/setup', {
      method: 'POST',
      body: JSON.stringify(form)
    })
    store.setSession(data.user)
    store.toast('Conta criada. Bem-vindo ao Guardei!')
    await router.replace('/')
  } catch (error) {
    if (error instanceof ApiError && Object.keys(error.fields).length) {
      Object.assign(errors, error.fields)
      step.value = errors.password || errors.passwordConfirmation ? 2 : 1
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
  <main class="mx-auto w-full max-w-4xl px-4 py-8 md:px-6 lg:py-14">
    <div
      class="rise overflow-hidden rounded-2xl border border-[var(--border)] bg-white shadow-xl shadow-slate-900/5"
    >
      <section class="border-b border-[var(--border)] p-6 sm:p-10" style="background: var(--bg)">
        <RouterLink
          to="/sobre"
          class="inline-flex items-center gap-2 text-xl font-bold text-slate-900 no-underline"
        >
          <PiggyBank :size="28" class="text-[var(--accent)]" aria-hidden="true" />
          Guardei
        </RouterLink>
        <h1 class="font-display mt-5 text-3xl leading-tight font-bold text-slate-900">
          Bem-vindo à sua instância
        </h1>
        <p class="mt-2 max-w-2xl leading-relaxed text-[var(--dim)]">
          Esta cópia do Guardei roda na sua conta e os dados ficam só com você. Crie o primeiro
          usuário para começar a guardar — depois disso, o setup fecha e ninguém mais se cadastra
          por aqui.
        </p>
      </section>

      <section class="p-6 sm:p-10" aria-label="Configurar o Guardei">
        <Stepper :steps="steps" :current="step" @select="goTo" />

        <form @submit.prevent="step === steps.length - 1 ? submit() : next()" novalidate>
          <div class="step-stage">
            <Transition :name="stepDirection" mode="out-in">
              <div :key="step">
                <div v-if="step === 0">
                  <h2 class="font-display text-lg font-semibold text-[var(--text)]">
                    Como funciona
                  </h2>
                  <ul class="mt-4 space-y-3 text-sm leading-relaxed text-[var(--dim)]">
                    <li class="flex gap-2.5">
                      <Check
                        :size="18"
                        class="mt-0.5 shrink-0 text-[var(--income)]"
                        aria-hidden="true"
                      />
                      Você cria desafios de 52 semanas ou caixinhas e registra cada depósito. O
                      dinheiro continua no seu banco.
                    </li>
                    <li class="flex gap-2.5">
                      <Check
                        :size="18"
                        class="mt-0.5 shrink-0 text-[var(--income)]"
                        aria-hidden="true"
                      />
                      Seus desafios e depósitos ficam no banco da sua conta Cloudflare, sem
                      serviço de terceiros no caminho.
                    </li>
                    <li class="flex gap-2.5">
                      <ShieldCheck
                        :size="18"
                        class="mt-0.5 shrink-0 text-[var(--accent)]"
                        aria-hidden="true"
                      />
                      A conta que você criar agora é a única desta instância. Guarde bem a senha:
                      ainda não há recuperação por e-mail.
                    </li>
                  </ul>
                </div>

                <div v-else-if="step === 1" class="form-grid">
                  <Field label="Nome" span="span-6" :error="errors.name">
                    <input
                      v-model="form.name"
                      class="cfp-input"
                      type="text"
                      maxlength="120"
                      autocomplete="name"
                      placeholder="Como podemos te chamar?"
                      :aria-invalid="Boolean(errors.name)"
                      @input="delete errors.name"
                    />
                  </Field>
                  <Field label="E-mail" span="span-6" :error="errors.email">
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
                </div>

                <div v-else-if="step === 2" class="form-grid">
                  <Field label="Senha" span="span-6" :error="errors.password">
                    <PasswordField
                      id="setup-password"
                      v-model="form.password"
                      autocomplete="new-password"
                      placeholder="Pelo menos 8 caracteres"
                      :invalid="Boolean(errors.password)"
                      @input="delete errors.password"
                    />
                    <div v-if="form.password" class="mt-2" aria-live="polite">
                      <div class="flex gap-1" aria-hidden="true">
                        <span
                          v-for="n in 5"
                          :key="n"
                          class="h-1.5 flex-1 rounded-full"
                          :style="{
                            background:
                              n <= passwordStrength.score
                                ? passwordStrength.score <= 2
                                  ? 'var(--warn)'
                                  : 'var(--income)'
                                : 'var(--surface-2)'
                          }"
                        />
                      </div>
                      <p class="mt-1 text-xs text-[var(--dim)]">
                        Força da senha: {{ passwordStrength.label }}. Uma frase longa é uma ótima
                        senha.
                      </p>
                    </div>
                    <p v-else class="mt-2 text-xs text-[var(--dim)]">
                      Pelo menos 8 caracteres. Uma frase longa é uma ótima senha.
                    </p>
                  </Field>
                  <Field
                    label="Confirme a senha"
                    span="span-6"
                    :error="errors.passwordConfirmation"
                  >
                    <PasswordField
                      id="setup-password-confirmation"
                      v-model="form.passwordConfirmation"
                      autocomplete="new-password"
                      placeholder="Repita a senha"
                      :invalid="Boolean(errors.passwordConfirmation)"
                      @input="delete errors.passwordConfirmation"
                    />
                  </Field>
                </div>

                <div v-else>
                  <h2 class="font-display text-lg font-semibold text-[var(--text)]">
                    Confira e crie sua conta
                  </h2>
                  <dl class="review-list mt-2">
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
                    <div class="review-row">
                      <dt>Instância</dt>
                      <dd>Sua, na sua conta Cloudflare. O setup fecha após a criação.</dd>
                    </div>
                  </dl>
                </div>
              </div>
            </Transition>
          </div>

          <div class="form-actions">
            <button
              v-if="step > 0"
              type="button"
              class="btn-ghost-outline"
              :disabled="busy"
              @click="step--"
            >
              Voltar
            </button>
            <span v-else></span>
            <div class="right">
              <button v-if="step < steps.length - 1" type="submit" class="btn-primary-cfp">
                {{ step === 0 ? 'Começar' : 'Avançar' }}
              </button>
              <button v-else type="submit" class="btn-primary-cfp" :disabled="busy">
                {{ busy ? 'Criando…' : 'Criar conta e entrar' }}
              </button>
            </div>
          </div>
        </form>
      </section>
    </div>
  </main>
</template>
