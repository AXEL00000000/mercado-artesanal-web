import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { ErrorApi, get, post, put } from '@/shared/api/cliente'
import type {
  DatosLogin,
  DatosRegistro,
  RespuestaAuth,
  RespuestaError,
  Usuario,
} from '@/shared/api/tipos'

/** PUT /auth/perfil: el correo y el rol no se cambian aquí. */
export interface DatosPerfil {
  nombre: string
  telefono: string | null
}

/** PUT /auth/password */
export interface DatosCambioPassword {
  actual: string
  nueva: string
}

const URL_API = import.meta.env.VITE_API_URL.replace(/\/$/, '')
const PASSWORD_ACTUAL_INCORRECTA = 'La contraseña actual no es correcta'

const CLAVE_TOKEN = 'ma.token'
const CLAVE_USUARIO = 'ma.usuario'

function leerUsuarioGuardado(): Usuario | null {
  const guardado = localStorage.getItem(CLAVE_USUARIO)
  if (!guardado) return null
  try {
    return JSON.parse(guardado) as Usuario
  } catch {
    return null
  }
}

export const useSesionStore = defineStore('sesion', () => {
  const token = ref<string | null>(localStorage.getItem(CLAVE_TOKEN))
  const usuario = ref<Usuario | null>(leerUsuarioGuardado())
  const perfilCargado = ref(false)

  const estaAutenticado = computed(() => token.value !== null)
  const esAdmin = computed(() => usuario.value?.rol === 'admin')
  const esEvaluador = computed(() => usuario.value?.rol === 'evaluador')
  const tieneTaller = computed(() => Boolean(usuario.value?.productor))

  function guardar(nuevoToken: string | null, nuevoUsuario: Usuario | null) {
    token.value = nuevoToken
    usuario.value = nuevoUsuario
    if (nuevoToken) localStorage.setItem(CLAVE_TOKEN, nuevoToken)
    else localStorage.removeItem(CLAVE_TOKEN)
    if (nuevoUsuario) localStorage.setItem(CLAVE_USUARIO, JSON.stringify(nuevoUsuario))
    else localStorage.removeItem(CLAVE_USUARIO)
  }

  async function cargarPerfil() {
    const perfil = await get<Usuario>('/auth/perfil')
    guardar(token.value, perfil)
    perfilCargado.value = true
    return perfil
  }

  async function iniciar(respuesta: RespuestaAuth) {
    guardar(respuesta.token, respuesta.usuario)
    // login y registro no traen el taller; el perfil sí
    return cargarPerfil()
  }

  async function login(datos: DatosLogin) {
    return iniciar(await post<RespuestaAuth>('/auth/login', datos))
  }

  async function registrar(datos: DatosRegistro) {
    return iniciar(await post<RespuestaAuth>('/auth/registro', datos))
  }

  /** Guarda nombre y teléfono; el encabezado cambia solo porque lee `usuario`. */
  async function actualizarPerfil(datos: DatosPerfil) {
    const perfil = await put<Usuario>('/auth/perfil', datos)
    guardar(token.value, perfil)
    return perfil
  }

  /**
   * No usa cliente.ts a propósito: la API responde 401 cuando la contraseña actual
   * está mal, y cliente.ts cierra la sesión con cualquier 401.
   */
  async function cambiarPassword(datos: DatosCambioPassword) {
    let respuesta: Response
    try {
      respuesta = await fetch(`${URL_API}/auth/password`, {
        method: 'PUT',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token.value}`,
        },
        body: JSON.stringify(datos),
      })
    } catch {
      throw new ErrorApi(0, 'No se pudo conectar con el servidor. Revisa tu conexión.')
    }
    if (respuesta.ok) return

    const cuerpo = (await respuesta.json().catch(() => null)) as RespuestaError | null
    const mensaje = cuerpo?.error ?? `Error ${respuesta.status}`
    // Cualquier otro 401 es un token vencido o inválido: ahí sí se cierra la sesión
    if (respuesta.status === 401 && mensaje !== PASSWORD_ACTUAL_INCORRECTA) logout()
    throw new ErrorApi(respuesta.status, mensaje, cuerpo?.detalles ?? [])
  }

  function logout() {
    guardar(null, null)
    perfilCargado.value = false
  }

  return {
    token,
    usuario,
    perfilCargado,
    estaAutenticado,
    esAdmin,
    esEvaluador,
    tieneTaller,
    login,
    registrar,
    cargarPerfil,
    actualizarPerfil,
    cambiarPassword,
    logout,
  }
})
