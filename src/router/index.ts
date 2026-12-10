import { createRouter, createWebHashHistory } from 'vue-router'
import Home from '@/views/Home.vue'

const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: Home
    },
    {
      path: '/draw',
      name: 'draw',
      component: () => import('@/views/Draw.vue')
    },
    {
      path: '/check',
      name: 'check',
      component: () => import('@/views/CheckLists.vue')
    },
    {
      path: '/results',
      name: 'results',
      component: () => import('@/views/Results.vue')
    },
    {
      path: '/settings',
      name: 'settings',
      component: () => import('@/views/Settings.vue')
    }
  ]
})

export default router