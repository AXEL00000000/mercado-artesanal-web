import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'login',
    component: () => import('./views/LoginView.vue'),
    meta: { titulo: 'Entrar' },
  },
  {
    path: '/registro',
    name: 'registro',
    component: () => import('./views/RegistroView.vue'),
    meta: { titulo: 'Crear cuenta' },
  },
  {
    path: '/perfil',
    name: 'perfil',
    component: () => import('./views/PerfilView.vue'),
    meta: { requiereSesion: true, titulo: 'Mi perfil' },
  },
]

export default routes
