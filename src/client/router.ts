import { createRouter, createWebHistory } from 'vue-router'
import { useAppStore } from './stores/app'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'overview', component: () => import('./views/OverviewView.vue'), meta: { requiresAuth: true } },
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
    { path: '/:pathMatch(.*)*', redirect: '/' }
  ]
})

router.beforeEach(async (to) => {
  const store = useAppStore()
  await store.bootstrap()
  if (store.setupRequired) {
    return to.name === 'setup' ? true : { name: 'setup' }
  }
  if (to.name === 'setup') {
    return store.user ? { name: 'overview' } : { name: 'login' }
  }
  if (to.meta.requiresAuth && !store.user) return { name: 'login' }
  if (to.name === 'login' && store.user) return { name: 'overview' }
  return true
})
