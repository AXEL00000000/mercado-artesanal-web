import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '/admin/evaluadores',
    name: 'admin-evaluadores',
    component: () => import('./views/EvaluadoresView.vue'),
    meta: { soloAdmin: true, titulo: 'Evaluadores · Admin' },
  },
]

export default routes
