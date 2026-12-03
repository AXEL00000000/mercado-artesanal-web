import { computed } from 'vue'
import { useSesionStore } from '@/stores/sesion'
import type { PestanaPanel } from '@/shared/components/tipos'

const TALLERES: PestanaPanel = { etiqueta: 'Talleres', to: { name: 'admin-talleres' } }
const CATALOGOS: PestanaPanel = { etiqueta: 'Catálogos', to: { name: 'admin-catalogos' } }
const EVALUADORES: PestanaPanel = { etiqueta: 'Evaluadores', to: { name: 'admin-evaluadores' } }

/** Pestañas del panel de administración: el evaluador solo ve "Talleres". */
export function usePestanasAdmin() {
  const sesion = useSesionStore()
  return computed<PestanaPanel[]>(() =>
    sesion.esAdmin ? [TALLERES, CATALOGOS, EVALUADORES] : [TALLERES],
  )
}
