import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { get } from '@/shared/api/cliente'
import type { RolAsignable, UsuarioAdmin } from '@/shared/api/tipos'

const ESPERA_BUSQUEDA_MS = 300

/**
 * Lista de GET /admin/usuarios filtrada por rol, con búsqueda por nombre o correo.
 * Busca 300 ms después de que se deja de escribir y descarta respuestas de búsquedas viejas.
 * Con `minimoCaracteres` mayor a 0 no consulta hasta que el texto alcanza ese largo.
 */
export function useListaUsuarios(rol: RolAsignable, minimoCaracteres = 0) {
  const termino = ref('')
  const usuarios = ref<UsuarioAdmin[]>([])
  const cargando = ref(minimoCaracteres === 0)
  const error = ref<unknown>(null)
  const busquedaActiva = computed(() => termino.value.trim().length >= minimoCaracteres)

  let temporizador: ReturnType<typeof setTimeout> | undefined
  let ultimaSolicitud = 0

  async function cargar() {
    clearTimeout(temporizador)
    const solicitud = ++ultimaSolicitud
    const q = termino.value.trim()

    if (q.length < minimoCaracteres) {
      usuarios.value = []
      error.value = null
      cargando.value = false
      return
    }

    cargando.value = true
    error.value = null
    try {
      const datos = await get<UsuarioAdmin[]>('/admin/usuarios', { rol, q })
      if (solicitud === ultimaSolicitud) usuarios.value = datos
    } catch (err) {
      if (solicitud === ultimaSolicitud) error.value = err
    } finally {
      if (solicitud === ultimaSolicitud) cargando.value = false
    }
  }

  watch(termino, () => {
    clearTimeout(temporizador)
    temporizador = setTimeout(() => void cargar(), ESPERA_BUSQUEDA_MS)
  })

  onBeforeUnmount(() => clearTimeout(temporizador))

  return { termino, usuarios, cargando, error, busquedaActiva, cargar }
}
