<script setup lang="ts">
// Landing pública do Guardei: quem chega deslogado na raiz vê esta
// página; logado, a raiz é a Visão geral e a landing continua em
// /sobre para mostrar e compartilhar. O visual do produto é a própria
// interface (caixinhas com as cédulas reais, seleção múltipla, barra
// de depositar), nada de ilustração genérica.
import { RouterLink } from 'vue-router'
import {
  CalendarRange,
  Check,
  CloudUpload,
  Github,
  LayoutGrid,
  Lock,
  Medal,
  MousePointerClick,
  PiggyBank,
  ShieldCheck
} from 'lucide-vue-next'
import { useAppStore } from '../stores/app'
import { DEPLOY_URL, GITHUB_URL } from '../links'
import { NOTE_IMAGES } from '../notes'
import { formatCents } from '../utils'

const store = useAppStore()

// Amostra fiel da grade de caixinhas: depositada opaca com check
// verde, selecionadas com anel azul, pendentes normais.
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
            class="hidden items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 no-underline transition-colors hover:bg-[var(--surface-2)] hover:text-slate-900 sm:inline-flex"
          >
            <Github :size="17" aria-hidden="true" />
            GitHub
          </a>
          <RouterLink
            v-if="store.user"
            to="/"
            class="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 no-underline transition-colors hover:bg-[var(--surface-2)]"
          >
            Abrir o app
          </RouterLink>
          <RouterLink
            v-else-if="!store.setupRequired"
            to="/login"
            class="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 no-underline transition-colors hover:bg-[var(--surface-2)]"
          >
            Entrar
          </RouterLink>
          <a
            :href="DEPLOY_URL"
            target="_blank"
            rel="noopener"
            class="btn-primary-cfp gap-2"
          >
            <CloudUpload :size="17" aria-hidden="true" />
            <span class="hidden sm:inline">Deploy to Cloudflare</span>
            <span class="sm:hidden">Deploy</span>
          </a>
        </nav>
      </div>
    </header>

    <main>
      <!-- Hero -->
      <section class="border-b border-[var(--border)]" style="background: var(--bg)">
        <div
          class="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-12 md:px-6 lg:grid-cols-2 lg:py-20"
        >
          <div class="rise">
            <p
              class="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-white px-3 py-1 text-xs font-semibold text-[var(--dim)]"
            >
              <ShieldCheck :size="14" class="text-[var(--accent)]" aria-hidden="true" />
              Open source · você hospeda a sua instância
            </p>
            <h1
              class="font-display mt-4 text-4xl leading-tight font-bold text-slate-900 sm:text-5xl"
            >
              Guarde dinheiro com desafios que cabem no seu bolso
            </h1>
            <p class="mt-4 max-w-xl text-base leading-relaxed text-[var(--dim)] sm:text-lg">
              O Guardei não guarda o seu dinheiro: você guarda no seu banco, do seu jeito, e
              registra cada depósito aqui para manter o ritmo — semana a semana ou caixinha a
              caixinha.
            </p>
            <div class="mt-7 flex flex-wrap items-center gap-3">
              <a
                :href="DEPLOY_URL"
                target="_blank"
                rel="noopener"
                class="btn-primary-cfp min-h-12 gap-2 px-5 text-base"
              >
                <CloudUpload :size="19" aria-hidden="true" />
                Deploy to Cloudflare
              </a>
              <a href="#como-funciona" class="btn-ghost-outline min-h-12 px-5 text-base">
                Ver como funciona
              </a>
            </div>
            <p class="mt-4 text-sm text-[var(--dim)]">
              Grátis para hospedar na sua conta Cloudflare. Sem cadastro em serviço de ninguém:
              seus dados ficam só com você.
            </p>
          </div>

          <!-- Mock fiel da interface -->
          <div
            class="rise rounded-2xl border border-[var(--border)] bg-white p-4 shadow-xl shadow-slate-900/5 sm:p-5"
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
                  v-if="box.state === 'done'"
                  class="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full text-white"
                  style="background: var(--income)"
                >
                  <Check :size="13" :stroke-width="3" />
                </span>
                <span
                  v-else-if="box.state === 'selected'"
                  class="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full text-white"
                  style="background: var(--accent)"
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
              <span class="btn-ghost-outline min-h-10 px-3">Cancelar</span>
              <span class="btn-primary-cfp min-h-10 px-4">Depositar</span>
            </div>
            <p class="mt-3 flex items-center gap-1.5 text-xs text-[var(--dim)]">
              <MousePointerClick :size="14" aria-hidden="true" />
              Toque nas caixinhas para selecionar várias e depositar de uma vez.
            </p>
          </div>
        </div>
      </section>

      <!-- Os dois desafios -->
      <section id="como-funciona" class="mx-auto w-full max-w-6xl px-4 py-14 md:px-6">
        <h2 class="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
          Dois desafios, um hábito
        </h2>
        <p class="mt-2 max-w-2xl text-[var(--dim)]">
          Escolha o ritmo que combina com você — ou toque os dois ao mesmo tempo.
        </p>
        <div class="mt-8 grid gap-4 md:grid-cols-2">
          <article class="rounded-2xl border border-[var(--border)] bg-white p-6">
            <span
              class="flex h-11 w-11 items-center justify-center rounded-xl"
              style="background: var(--accent-soft); color: var(--accent)"
              aria-hidden="true"
            >
              <CalendarRange :size="22" />
            </span>
            <h3 class="font-display mt-4 text-lg font-semibold text-[var(--text)]">52 semanas</h3>
            <p class="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
              Você informa o valor inicial e ele cresce semana a semana: na semana 1, o valor
              inicial; na semana 2, o dobro. Começando com R$ 15, são R$ 20.670 ao fim do ano —
              com as semanas agrupadas por mês e a composição em cédulas de cada depósito.
            </p>
          </article>
          <article class="rounded-2xl border border-[var(--border)] bg-white p-6">
            <span
              class="flex h-11 w-11 items-center justify-center rounded-xl"
              style="background: var(--accent-soft); color: var(--accent)"
              aria-hidden="true"
            >
              <LayoutGrid :size="22" />
            </span>
            <h3 class="font-display mt-4 text-lg font-semibold text-[var(--text)]">Caixinhas</h3>
            <p class="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
              Depósitos sorteados com as notas reais do real, de R$ 2 a R$ 200. Você escolhe
              quantas caixinhas, quais cédulas entram e o nível — fácil, médio ou difícil — e
              guarda no seu ritmo, sem data marcada.
            </p>
          </article>
        </div>

        <div class="mt-4 grid gap-4 md:grid-cols-3">
          <article class="rounded-2xl border border-[var(--border)] bg-white p-6">
            <span
              class="flex h-11 w-11 items-center justify-center rounded-xl"
              style="background: var(--accent-soft); color: var(--accent)"
              aria-hidden="true"
            >
              <MousePointerClick :size="22" />
            </span>
            <h3 class="font-display mt-4 font-semibold text-[var(--text)]">
              Depositar e sacar em massa
            </h3>
            <p class="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
              Juntou vários depósitos? Toque em cada um, confira o total na barra e confirme uma
              vez só. Precisou do dinheiro de volta, selecione as depositadas e saque do mesmo
              jeito.
            </p>
          </article>
          <article class="rounded-2xl border border-[var(--border)] bg-white p-6">
            <span
              class="flex h-11 w-11 items-center justify-center rounded-xl"
              style="background: var(--accent-soft); color: var(--accent)"
              aria-hidden="true"
            >
              <PiggyBank :size="22" />
            </span>
            <h3 class="font-display mt-4 font-semibold text-[var(--text)]">Visão geral</h3>
            <p class="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
              Quanto você já guardou, quanto falta para a meta, qual é o próximo depósito e os
              mais recentes — tudo calculado dos seus registros, sem planilha.
            </p>
          </article>
          <article class="rounded-2xl border border-[var(--border)] bg-white p-6">
            <span
              class="flex h-11 w-11 items-center justify-center rounded-xl"
              style="background: var(--warn-soft); color: var(--warn)"
              aria-hidden="true"
            >
              <Medal :size="22" />
            </span>
            <h3 class="font-display mt-4 font-semibold text-[var(--text)]">Medalhas secretas</h3>
            <p class="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
              Mais de 30 medalhas de economia esperam por você — mas os requisitos são segredo.
              Nada de lista para forçar: guarde com constância e elas se revelam sozinhas.
            </p>
            <p class="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--dim)]">
              <Lock :size="13" aria-hidden="true" />
              Medalha secreta · continue guardando para revelar
            </p>
          </article>
        </div>
      </section>

      <!-- Self-host -->
      <section class="border-y border-[var(--border)]" style="background: var(--bg)">
        <div class="mx-auto w-full max-w-6xl px-4 py-14 md:px-6">
          <h2 class="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
            Sua instância em 3 passos
          </h2>
          <p class="mt-2 max-w-2xl text-[var(--dim)]">
            O Guardei é self-hosted: em vez de criar conta num serviço, você hospeda a sua cópia
            na sua conta da Cloudflare.
          </p>
          <ol class="mt-8 grid gap-4 md:grid-cols-3">
            <li class="rounded-2xl border border-[var(--border)] bg-white p-6">
              <p class="font-display text-sm font-bold text-[var(--accent)]">Passo 1</p>
              <h3 class="font-display mt-1 font-semibold text-[var(--text)]">
                Clique em Deploy to Cloudflare
              </h3>
              <p class="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
                A Cloudflare copia o repositório para a sua conta, provisiona o Worker e o banco
                D1 e aplica as migrations. Sem segredos para configurar.
              </p>
            </li>
            <li class="rounded-2xl border border-[var(--border)] bg-white p-6">
              <p class="font-display text-sm font-bold text-[var(--accent)]">Passo 2</p>
              <h3 class="font-display mt-1 font-semibold text-[var(--text)]">
                Entre com GitHub e Cloudflare
              </h3>
              <p class="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
                Se ainda não tiver, crie as contas gratuitas do GitHub e da Cloudflare no caminho.
                É a sua cópia do código, atualizável por você.
              </p>
            </li>
            <li class="rounded-2xl border border-[var(--border)] bg-white p-6">
              <p class="font-display text-sm font-bold text-[var(--accent)]">Passo 3</p>
              <h3 class="font-display mt-1 font-semibold text-[var(--text)]">
                Abra a URL e faça o setup
              </h3>
              <p class="mt-1.5 text-sm leading-relaxed text-[var(--dim)]">
                No primeiro acesso, o Guardei pede a criação do seu usuário. Depois disso o setup
                fecha: a instância é só sua, sem cadastro aberto.
              </p>
            </li>
          </ol>
          <div class="mt-8 flex flex-wrap items-center gap-3">
            <a
              :href="DEPLOY_URL"
              target="_blank"
              rel="noopener"
              class="btn-primary-cfp min-h-12 gap-2 px-5 text-base"
            >
              <CloudUpload :size="19" aria-hidden="true" />
              Deploy to Cloudflare
            </a>
            <a
              :href="GITHUB_URL"
              target="_blank"
              rel="noopener"
              class="btn-ghost-outline min-h-12 gap-2 px-5 text-base"
            >
              <Github :size="18" aria-hidden="true" />
              Ver o código no GitHub
            </a>
          </div>
        </div>
      </section>

      <!-- Privacidade -->
      <section class="mx-auto w-full max-w-6xl px-4 py-14 md:px-6">
        <div class="grid items-start gap-8 lg:grid-cols-2">
          <div>
            <h2 class="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
              Seus dados, na sua conta
            </h2>
            <p class="mt-3 leading-relaxed text-[var(--dim)]">
              Como cada pessoa hospeda a própria instância, não existe um banco central com os
              desafios de todo mundo. Seus registros ficam no D1 da sua conta Cloudflare, o
              código é aberto sob licença MIT e a autenticação segue as boas práticas: senha com
              hash forte, sessão revogável e limite de tentativas de login.
            </p>
          </div>
          <ul class="space-y-3 text-sm text-[var(--dim)]">
            <li class="flex gap-2.5">
              <Check :size="18" class="mt-0.5 shrink-0 text-[var(--income)]" aria-hidden="true" />
              O dinheiro fica no seu banco — o Guardei só registra e incentiva.
            </li>
            <li class="flex gap-2.5">
              <Check :size="18" class="mt-0.5 shrink-0 text-[var(--income)]" aria-hidden="true" />
              Sem rastreadores, sem anúncios e sem cadastro aberto na sua instância.
            </li>
            <li class="flex gap-2.5">
              <Check :size="18" class="mt-0.5 shrink-0 text-[var(--income)]" aria-hidden="true" />
              Funciona bem no celular: toque nas caixinhas, selecione várias e deposite.
            </li>
          </ul>
        </div>
      </section>
    </main>

    <footer class="border-t border-[var(--border)]" style="background: var(--bg)">
      <div
        class="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-3 px-4 py-8 text-sm text-[var(--dim)] md:px-6"
      >
        <span class="inline-flex items-center gap-2 font-bold text-slate-900">
          <PiggyBank :size="20" class="text-[var(--accent)]" aria-hidden="true" />
          Guardei
        </span>
        <span>Desafios para guardar dinheiro, na sua própria instância.</span>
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
          <a
            :href="DEPLOY_URL"
            target="_blank"
            rel="noopener"
            class="font-semibold text-[var(--accent)] no-underline hover:underline"
          >
            Deploy to Cloudflare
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
