<script setup lang="ts">
// Landing pública enxuta: hero curto, mock da interface, três
// destaques e self-host em 3 passos. Deslogado na raiz é esta
// página; logado, a raiz é a Visão geral e a landing fica em /sobre.
import { RouterLink } from 'vue-router'
import { CalendarRange, Check, Github, LayoutGrid, Medal, PiggyBank } from 'lucide-vue-next'
import { useAppStore } from '../stores/app'
import { DEPLOY_BUTTON_IMG, DEPLOY_URL, GITHUB_URL } from '../links'
import { NOTE_IMAGES } from '../notes'
import { formatCents } from '../utils'

const store = useAppStore()

const sampleBoxes = [
  { cents: 2000, state: 'done' },
  { cents: 5000, state: 'done' },
  { cents: 1000, state: 'selected' },
  { cents: 10000, state: 'selected' },
  { cents: 500, state: 'pending' },
  { cents: 2000, state: 'pending' },
  { cents: 5000, state: 'pending' },
  { cents: 200, state: 'pending' }
] as const
const selectedTotal = sampleBoxes
  .filter((box) => box.state === 'selected')
  .reduce((sum, box) => sum + box.cents, 0)
</script>

<template>
  <div class="bg-white">
    <header class="sticky top-0 z-40 border-b border-[var(--border)] bg-white/95 backdrop-blur">
      <div class="mx-auto flex min-h-16 w-full max-w-6xl items-center gap-3 px-4 md:px-6">
        <RouterLink
          to="/sobre"
          class="inline-flex items-center gap-2 text-lg font-bold text-slate-900 no-underline"
          aria-label="Guardei"
        >
          <PiggyBank :size="26" class="text-[var(--accent)]" aria-hidden="true" />
          Guardei
        </RouterLink>
        <nav class="ml-auto flex items-center gap-2" aria-label="Landing">
          <a
            :href="GITHUB_URL"
            target="_blank"
            rel="noopener"
            class="hidden items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 no-underline hover:bg-[var(--surface-2)] hover:text-slate-900 sm:inline-flex"
          >
            <Github :size="17" aria-hidden="true" />
            GitHub
          </a>
          <RouterLink
            v-if="store.user"
            to="/"
            class="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 no-underline hover:bg-[var(--surface-2)]"
          >
            Abrir o app
          </RouterLink>
          <RouterLink
            v-else-if="!store.setupRequired"
            to="/login"
            class="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 no-underline hover:bg-[var(--surface-2)]"
          >
            Entrar
          </RouterLink>
          <a :href="DEPLOY_URL" target="_blank" rel="noopener" aria-label="Deploy to Cloudflare">
            <img :src="DEPLOY_BUTTON_IMG" alt="Deploy to Cloudflare" class="block h-9 w-36 max-w-full object-contain sm:h-10 sm:w-44" />
          </a>
        </nav>
      </div>
    </header>

    <main>
      <section class="border-b border-[var(--border)]" style="background: var(--bg)">
        <div class="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-12 md:px-6 lg:grid-cols-2 lg:py-16">
          <div class="rise min-w-0">
            <h1 class="font-display text-4xl leading-tight font-bold text-slate-900 sm:text-5xl">
              Guarde dinheiro, um depósito de cada vez
            </h1>
            <p class="mt-4 max-w-xl text-base leading-relaxed text-[var(--dim)] sm:text-lg">
              Desafios de 52 semanas e caixinhas na sua própria instância. O dinheiro fica no seu
              banco; o Guardei registra cada depósito e mantém o ritmo.
            </p>
            <div class="mt-7 flex flex-wrap items-center gap-4">
              <a :href="DEPLOY_URL" target="_blank" rel="noopener" aria-label="Deploy to Cloudflare">
                <img :src="DEPLOY_BUTTON_IMG" alt="Deploy to Cloudflare" class="block h-12 w-56 max-w-full object-contain object-left" />
              </a>
              <RouterLink
                v-if="store.user"
                to="/"
                class="btn-ghost-outline min-h-12 px-5 text-base"
              >
                Abrir o app
              </RouterLink>
              <RouterLink
                v-else-if="!store.setupRequired"
                to="/login"
                class="btn-ghost-outline min-h-12 px-5 text-base"
              >
                Entrar
              </RouterLink>
            </div>
            <p class="mt-4 text-sm text-[var(--dim)]">
              Open source e self-hosted: seus dados ficam só na sua conta Cloudflare.
            </p>
          </div>

          <div
            class="rise min-w-0 rounded-2xl border border-[var(--border)] bg-white p-4 shadow-xl shadow-slate-900/5 sm:p-5"
            role="img"
            aria-label="Tela do Guardei: grade de caixinhas com notas reais, duas selecionadas para depositar"
          >
            <div class="flex items-baseline justify-between gap-3">
              <div>
                <p class="font-display font-semibold text-[var(--text)]">Caixinhas da viagem</p>
                <p class="text-xs text-[var(--dim)]">100 caixinhas · nível médio</p>
              </div>
              <p class="tnum text-sm font-semibold text-[var(--text)]">
                {{ formatCents(18400) }}
                <span class="font-normal text-[var(--dim)]">guardados</span>
              </p>
            </div>
            <div class="mt-3 h-2 overflow-hidden rounded-full bg-[var(--surface-2)]">
              <div
                class="h-full rounded-full"
                style="width: 38%; background: linear-gradient(90deg, #2563eb, #38bdf8)"
              />
            </div>
            <div class="mt-4 grid grid-cols-4 gap-2.5" aria-hidden="true">
              <div
                v-for="(box, index) in sampleBoxes"
                :key="index"
                class="relative rounded-[var(--radius)]"
                :style="
                  box.state === 'selected'
                    ? { boxShadow: '0 0 0 3px var(--accent)', background: 'var(--accent-soft)' }
                    : { boxShadow: '0 0 0 1px var(--border)' }
                "
              >
                <img
                  :src="NOTE_IMAGES[box.cents]"
                  alt=""
                  class="block aspect-[577/336] w-full rounded-[var(--radius)]"
                  :class="{ 'opacity-35': box.state === 'done' }"
                />
                <span
                  v-if="box.state !== 'pending'"
                  class="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full text-white"
                  :style="{ background: box.state === 'done' ? 'var(--income)' : 'var(--accent)' }"
                >
                  <Check :size="13" :stroke-width="3" />
                </span>
              </div>
            </div>
            <div
              class="mt-4 flex items-center gap-3 rounded-[var(--radius)] border border-[var(--border)] bg-white px-3 py-2.5 shadow-lg shadow-slate-900/5"
              aria-hidden="true"
            >
              <p class="tnum min-w-0 flex-1 truncate text-sm font-semibold text-[var(--text)]">
                2 selecionados · {{ formatCents(selectedTotal) }}
              </p>
              <span class="btn-ghost-outline hidden min-h-10 px-3 min-[420px]:inline-flex">Cancelar</span>
              <span class="btn-primary-cfp min-h-10 px-4">Depositar</span>
            </div>
          </div>
        </div>
      </section>

      <section class="mx-auto w-full max-w-6xl px-4 py-10 md:px-6">
        <div class="grid gap-4 md:grid-cols-3">
          <article class="rounded-2xl border border-[var(--border)] bg-white p-5">
            <CalendarRange :size="22" class="text-[var(--accent)]" aria-hidden="true" />
            <h2 class="font-display mt-3 font-semibold text-[var(--text)]">Dois desafios</h2>
            <p class="mt-1 text-sm leading-relaxed text-[var(--dim)]">
              52 semanas com valor crescente ou caixinhas sorteadas com as notas reais do real.
            </p>
          </article>
          <article class="rounded-2xl border border-[var(--border)] bg-white p-5">
            <LayoutGrid :size="22" class="text-[var(--accent)]" aria-hidden="true" />
            <h2 class="font-display mt-3 font-semibold text-[var(--text)]">
              Depositar e sacar em massa
            </h2>
            <p class="mt-1 text-sm leading-relaxed text-[var(--dim)]">
              Toque em várias semanas ou caixinhas, confira o total e confirme uma vez só.
            </p>
          </article>
          <article class="rounded-2xl border border-[var(--border)] bg-white p-5">
            <Medal :size="22" style="color: var(--warn)" aria-hidden="true" />
            <h2 class="font-display mt-3 font-semibold text-[var(--text)]">Medalhas</h2>
            <p class="mt-1 text-sm leading-relaxed text-[var(--dim)]">
              Mais de 30 conquistas de economia — os requisitos são segredo, elas se revelam
              guardando.
            </p>
          </article>
        </div>

        <div
          class="mt-4 flex flex-col items-start gap-x-6 gap-y-4 rounded-2xl sm:flex-row sm:items-center border border-[var(--border)] p-5"
          style="background: var(--bg)"
        >
          <div class="min-w-0 flex-1">
            <h2 class="font-display font-semibold text-[var(--text)]">Sua instância em 3 passos</h2>
            <p class="mt-1 text-sm text-[var(--dim)]">
              1. Clique em Deploy · 2. Entre com GitHub e Cloudflare · 3. Abra a URL e crie seu
              usuário. Sem segredos para configurar.
            </p>
          </div>
          <a :href="DEPLOY_URL" target="_blank" rel="noopener" aria-label="Deploy to Cloudflare">
            <img :src="DEPLOY_BUTTON_IMG" alt="Deploy to Cloudflare" class="block h-11 w-48 max-w-full object-contain" />
          </a>
        </div>
      </section>
    </main>

    <footer class="border-t border-[var(--border)]" style="background: var(--bg)">
      <div class="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-3 px-4 py-6 text-sm text-[var(--dim)] md:px-6">
        <span class="inline-flex items-center gap-2 font-bold text-slate-900">
          <PiggyBank :size="20" class="text-[var(--accent)]" aria-hidden="true" />
          Guardei
        </span>
        <span>Open source, licença MIT.</span>
        <nav class="ml-auto flex items-center gap-4" aria-label="Rodapé">
          <a
            :href="GITHUB_URL"
            target="_blank"
            rel="noopener"
            class="inline-flex items-center gap-1.5 font-semibold no-underline hover:text-slate-900"
          >
            <Github :size="16" aria-hidden="true" />
            GitHub
          </a>
          <RouterLink v-if="store.user" to="/" class="font-semibold no-underline hover:text-slate-900">
            Abrir o app
          </RouterLink>
          <RouterLink
            v-else-if="!store.setupRequired"
            to="/login"
            class="font-semibold no-underline hover:text-slate-900"
          >
            Entrar
          </RouterLink>
        </nav>
      </div>
    </footer>
  </div>
</template>
