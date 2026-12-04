<script setup lang="ts">
import { reactive, ref, useTemplateRef } from 'vue'
import { useRouter } from 'vue-router'
import { useSesionStore } from '@/stores/sesion'
import { ErrorApi } from '@/shared/api/cliente'
import BotonBase from '@/shared/components/BotonBase.vue'
import MensajeError from '@/shared/components/MensajeError.vue'
import TarjetaAuth from '../components/TarjetaAuth.vue'
import CampoAuth from '../components/CampoAuth.vue'
import { PASSWORD_MINIMO, TELEFONO_VALIDO, enfocarPrimerError } from '../validacion'

const sesion = useSesionStore()
const router = useRouter()

// ── Datos personales ──────────────────────────────────────────────
const formularioDatos = useTemplateRef<HTMLFormElement>('formularioDatos')
const correo = ref(sesion.usuario?.email ?? '')
const datos = reactive({
  nombre: sesion.usuario?.nombre ?? '',
  telefono: sesion.usuario?.telefono ?? '',
})
const erroresDatos = reactive({ nombre: '', telefono: '' })
const errorDatos = ref<unknown>(null)
const guardandoDatos = ref(false)
const datosGuardados = ref(false)

// Al escribir se quita el error de ese campo y el aviso de "guardado"
function alEscribirDato(campo: keyof typeof erroresDatos) {
  erroresDatos[campo] = ''
  datosGuardados.value = false
}

function validarDatos(): boolean {
  const telefono = datos.telefono.trim()
  erroresDatos.nombre = datos.nombre.trim() ? '' : 'Escribe tu nombre.'
  erroresDatos.telefono =
    !telefono || TELEFONO_VALIDO.test(telefono) ? '' : 'Solo números, de 10 a 15 dígitos.'
  return !erroresDatos.nombre && !erroresDatos.telefono
}

async function guardarDatos() {
  if (guardandoDatos.value) return
  errorDatos.value = null
  datosGuardados.value = false
  if (!validarDatos()) {
    void enfocarPrimerError(formularioDatos.value)
    return
  }

  guardandoDatos.value = true
  try {
    const perfil = await sesion.actualizarPerfil({
      nombre: datos.nombre.trim(),
      telefono: datos.telefono.trim() || null,
    })
    datos.nombre = perfil.nombre
    datos.telefono = perfil.telefono ?? ''
    datosGuardados.value = true
  } catch (error) {
    errorDatos.value = error
  } finally {
    guardandoDatos.value = false
  }
}

// ── Cambiar contraseña ────────────────────────────────────────────
const formularioPassword = useTemplateRef<HTMLFormElement>('formularioPassword')
const password = reactive({ actual: '', nueva: '', confirmar: '' })
const erroresPassword = reactive({ actual: '', nueva: '', confirmar: '' })
const errorPassword = ref<unknown>(null)
const cambiandoPassword = ref(false)
const passwordCambiada = ref(false)

function alEscribirPassword(campo: keyof typeof erroresPassword) {
  erroresPassword[campo] = ''
  passwordCambiada.value = false
}

function validarPassword(): boolean {
  erroresPassword.actual = password.actual ? '' : 'Escribe tu contraseña actual.'
  if (password.nueva.length < PASSWORD_MINIMO) {
    erroresPassword.nueva = `La nueva contraseña debe tener al menos ${PASSWORD_MINIMO} caracteres.`
  } else if (password.nueva === password.actual) {
    erroresPassword.nueva = 'La nueva contraseña debe ser distinta de la actual.'
  } else {
    erroresPassword.nueva = ''
  }
  erroresPassword.confirmar =
    password.confirmar === password.nueva ? '' : 'Las contraseñas no coinciden.'
  return Object.values(erroresPassword).every((mensaje) => !mensaje)
}

async function cambiarPassword() {
  if (cambiandoPassword.value) return
  errorPassword.value = null
  passwordCambiada.value = false
  if (!validarPassword()) {
    void enfocarPrimerError(formularioPassword.value)
    return
  }

  cambiandoPassword.value = true
  try {
    await sesion.cambiarPassword({ actual: password.actual, nueva: password.nueva })
    password.actual = ''
    password.nueva = ''
    password.confirmar = ''
    passwordCambiada.value = true
  } catch (error) {
    if (!sesion.estaAutenticado) {
      // La sesión venció mientras estaba en la página
      void router.push({ name: 'login', query: { regreso: '/perfil' } })
    } else if (error instanceof ErrorApi && error.status === 401) {
      // "La contraseña actual no es correcta": se marca en su campo
      erroresPassword.actual = error.mensaje
      void enfocarPrimerError(formularioPassword.value)
    } else {
      errorPassword.value = error
    }
  } finally {
    cambiandoPassword.value = false
  }
}
</script>

<template>
  <TarjetaAuth titulo="Mi perfil" subtitulo="Revisa tus datos y cambia tu contraseña.">
    <form
      ref="formularioDatos"
      novalidate
      aria-labelledby="titulo-datos"
      @submit.prevent="guardarDatos"
    >
      <h2 id="titulo-datos" class="perfil__subtitulo">Tus datos</h2>

      <CampoAuth
        v-model="correo"
        etiqueta="Correo electrónico"
        tipo="email"
        autocomplete="username"
        readonly
        ayuda="El correo no se puede cambiar."
      />
      <CampoAuth
        v-model="datos.nombre"
        etiqueta="Nombre completo"
        autocomplete="name"
        maxlength="120"
        :error="erroresDatos.nombre"
        @input="alEscribirDato('nombre')"
      />
      <CampoAuth
        v-model="datos.telefono"
        etiqueta="Teléfono"
        tipo="tel"
        inputmode="numeric"
        autocomplete="tel"
        placeholder="9511234567"
        opcional
        ayuda="Solo números, de 10 a 15 dígitos."
        :error="erroresDatos.telefono"
        @input="alEscribirDato('telefono')"
      />

      <MensajeError v-if="errorDatos" :error="errorDatos" />
      <p v-if="datosGuardados" class="perfil__exito" role="status">✓ Tus datos se guardaron.</p>

      <BotonBase type="submit" bloque :cargando="guardandoDatos">
        {{ guardandoDatos ? 'Guardando…' : 'Guardar datos' }}
      </BotonBase>
    </form>

    <form
      ref="formularioPassword"
      class="perfil__password"
      novalidate
      aria-labelledby="titulo-password"
      @submit.prevent="cambiarPassword"
    >
      <h2 id="titulo-password" class="perfil__subtitulo">Cambiar contraseña</h2>

      <CampoAuth
        v-model="password.actual"
        etiqueta="Contraseña actual"
        tipo="password"
        autocomplete="current-password"
        :error="erroresPassword.actual"
        @input="alEscribirPassword('actual')"
      />
      <CampoAuth
        v-model="password.nueva"
        etiqueta="Nueva contraseña"
        tipo="password"
        autocomplete="new-password"
        :ayuda="`Mínimo ${PASSWORD_MINIMO} caracteres.`"
        :error="erroresPassword.nueva"
        @input="alEscribirPassword('nueva')"
      />
      <CampoAuth
        v-model="password.confirmar"
        etiqueta="Confirmar nueva contraseña"
        tipo="password"
        autocomplete="new-password"
        :error="erroresPassword.confirmar"
        @input="alEscribirPassword('confirmar')"
      />

      <MensajeError v-if="errorPassword" :error="errorPassword" />
      <p v-if="passwordCambiada" class="perfil__exito" role="status">
        ✓ Tu contraseña se cambió. Úsala la próxima vez que entres.
      </p>

      <BotonBase type="submit" bloque :cargando="cambiandoPassword">
        {{ cambiandoPassword ? 'Cambiando…' : 'Cambiar contraseña' }}
      </BotonBase>
    </form>
  </TarjetaAuth>
</template>

<style scoped>
.perfil__subtitulo {
  font-size: var(--texto-lg);
}

.perfil__password {
  padding-top: var(--space-5);
  border-top: var(--borde-fino) solid var(--color-linea);
}

.perfil__exito {
  padding: var(--space-3) var(--space-4);
  border-radius: var(--radius-control);
  background: var(--color-etiqueta-fondo);
  color: var(--color-etiqueta-texto);
  font-weight: 600;
}
</style>
