import { createRouter, createWebHistory } from 'vue-router'
import HomeView from './views/HomeView.vue'
import AuthView from './views/AuthView.vue'

const routes = [
  { path: '/', name: 'home', component: HomeView },
  { path: '/street', name: 'street', component: () => import('./views/shops/StreetView.vue') },
  { path: '/login', name: 'login', component: AuthView },
  {
    path: '/tools/recruitment',
    name: 'recruitment',
    component: () => import('./tools/recruitment/RecruitmentTracker.vue'),
  },
  {
    path: '/tools/literature',
    name: 'literature',
    component: () => import('./tools/literature/LiteratureTracker.vue'),
  },
  {
    path: '/tools/roomie',
    name: 'roomie',
    component: () => import('./tools/roomie/RoomieApp.vue'),
  },
  { path: '/tools/poem', name: 'tang-poetry', component: () => import('./tools/tang-poetry/TangPoetry.vue') },
  { path: '/tools/tang-poetry', redirect: '/tools/poem' },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 }
  },
})

export default router
