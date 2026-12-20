<script setup lang="ts">
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { useAppStore } from './stores/app'
import { PiggyBank } from 'lucide-vue-next'
import Toasts from './components/Toasts.vue'

const route = useRoute()
const router = useRouter()
const store = useAppStore()

async function logout() {
  await store.logout()
  await router.replace('/')
}

// Landing, login e setup têm cabeçalho próprio; o do app é só para
// as telas logadas.
const publicRoute = () =>
  ['landing', 'login', 'setup'].includes(String(route.name)) ||
  (route.name === 'home' && !store.user)
</script>

<template>
  <div class="min-h-screen">
    <header v-if="!publicRoute()" class="bg-white border-b border-slate-200 sticky top-0" style="z-index: 40">
      <div
        class="flex items-center gap-2 px-4 sm:gap-4 md:px-6"
        style="min-height: 4rem; max-width: 72rem; margin: 0 auto"
      >
        <RouterLink
          to="/"
          class="brand inline-flex items-center gap-2 font-bold text-slate-900 no-underline text-lg"
          aria-label="Guardei — Visão geral"
        >
          <PiggyBank :size="24" :stroke-width="2" class="text-[var(--accent)]" aria-hidden="true" />
          <span class="hidden min-[420px]:inline">Guardei</span>
        </RouterLink>
        <nav v-if="store.user" aria-label="Principal" class="flex items-center">
          <RouterLink
            to="/"
            class="px-2 py-2 text-sm font-semibold whitespace-nowrap no-underline border-b-2 sm:px-3"
            :class="
              route.path === '/'
                ? 'text-blue-700 border-blue-700'
                : 'text-slate-600 border-transparent'
            "
          >
            Visão geral
          </RouterLink>
          <RouterLink
            to="/desafios"
            class="px-2 py-2 text-sm font-semibold whitespace-nowrap no-underline border-b-2 sm:px-3"
            :class="
              route.path.startsWith('/desafios')
                ? 'text-blue-700 border-blue-700'
                : 'text-slate-600 border-transparent'
            "
          >
            Desafios
          </RouterLink>
          <RouterLink
            to="/medalhas"
            class="px-2 py-2 text-sm font-semibold whitespace-nowrap no-underline border-b-2 sm:px-3"
            :class="
              route.path.startsWith('/medalhas')
                ? 'text-blue-700 border-blue-700'
                : 'text-slate-600 border-transparent'
            "
          >
            Medalhas
          </RouterLink>
        </nav>
        <div v-if="store.user" class="flex items-center gap-3" style="margin-left: auto">
          <div class="text-right hidden sm:block">
            <p class="text-sm font-semibold" style="margin: 0">{{ store.user.name }}</p>
            <p class="text-xs text-slate-500" style="margin: 0">{{ store.user.email }}</p>
          </div>
          <button type="button" class="btn btn-outline" @click="logout">Sair</button>
        </div>
      </div>
    </header>
    <RouterView v-slot="{ Component, route: viewRoute }">
      <Transition name="page" mode="out-in">
        <component :is="Component" :key="viewRoute.fullPath" />
      </Transition>
    </RouterView>
  </div>
  <Toasts />
</template>
