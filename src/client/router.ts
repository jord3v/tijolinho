import { createRouter, createWebHistory } from 'vue-router'
import { useAppStore } from './stores/app'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    // Quem faz deploy recebe só o sistema: raiz logada é a Visão
    // geral, deslogada cai no login (guard abaixo) e instância nova
    // vai para o setup. A landing de divulgação vive fora do app,
    // em landing/index.html no repositório.
    {
      path: '/',
      name: 'home',
      component: () => import('./views/OverviewView.vue'),
      meta: { requiresAuth: true }
    },
    { path: '/sobre', redirect: '/' },
    { path: '/setup', name: 'setup', component: () => import('./views/SetupView.vue') },
    { path: '/login', name: 'login', component: () => import('./views/LoginView.vue') },
    {
      path: '/desafios',
      name: 'challenges',
      component: () => import('./views/ChallengesView.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/desafios/novo',
      name: 'challenge-new',
      component: () => import('./views/ChallengesView.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/desafios/:id',
      name: 'challenge-detail',
      component: () => import('./views/ChallengeDetailView.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/desafios/:id/editar',
      name: 'challenge-edit',
      component: () => import('./views/ChallengeDetailView.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/notificacoes',
      name: 'notifications',
      component: () => import('./views/NotificationsView.vue'),
      meta: { requiresAuth: true }
    },
    {
      path: '/medalhas',
      name: 'medals',
      component: () => import('./views/MedalsView.vue'),
      meta: { requiresAuth: true }
    },
    { path: '/:pathMatch(.*)*', redirect: '/' }
  ]
})

router.beforeEach(async (to) => {
  const store = useAppStore()
  await store.bootstrap()
  if (store.setupRequired) {
    // Instância nova: o primeiro acesso vai para o setup.
    return to.name === 'setup' ? true : { name: 'setup' }
  }
  if (to.name === 'setup') {
    return store.user ? { name: 'home' } : { name: 'login' }
  }
  if (to.meta.requiresAuth && !store.user) return { name: 'login' }
  if (to.name === 'login' && store.user) return { name: 'home' }
  return true
})
