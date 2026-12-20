<script setup lang="ts">
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { useAppStore } from './stores/app'
import Toasts from './components/Toasts.vue'

const route = useRoute()
const router = useRouter()
const store = useAppStore()

async function logout() {
  await store.logout()
  await router.replace('/login')
}
</script>

<template>
  <div class="min-h-screen">
    <header class="bg-white border-b border-slate-200 sticky top-0" style="z-index: 40">
      <div
        class="flex items-center gap-4 px-4 md:px-6"
        style="min-height: 4rem; max-width: 72rem; margin: 0 auto"
      >
        <RouterLink to="/desafios" class="brand font-bold text-slate-900 no-underline text-lg">
          <span class="brand-coin" aria-hidden="true">R$</span>
          Guardei
        </RouterLink>
        <nav v-if="store.user" aria-label="Principal">
          <RouterLink
            to="/desafios"
            class="px-3 py-2 text-sm font-semibold no-underline border-b-2"
            :class="
              route.path.startsWith('/desafios')
                ? 'text-blue-700 border-blue-700'
                : 'text-slate-600 border-transparent'
            "
          >
            Desafios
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
