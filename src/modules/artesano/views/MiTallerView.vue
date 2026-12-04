<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { del, enviarFormulario, ErrorApi, get, post, put } from '@/shared/api/cliente'
import type {
  Comunidad,
  EstadoVerificacion,
  MiTaller,
  MiTallerActualizado,
  TallerEntrada,
} from '@/shared/api/tipos'
import BotonBase from '@/shared/components/BotonBase.vue'
import DialogoConfirmar from '@/shared/components/DialogoConfirmar.vue'
import EstadoCarga from '@/shared/components/EstadoCarga.vue'
import LayoutPanel from '@/shared/components/LayoutPanel.vue'
import MensajeError from '@/shared/components/MensajeError.vue'
import PanelLateral from '@/shared/components/PanelLateral.vue'
import { formatearFecha } from '@/shared/utils/formato'
import { useSesionStore } from '@/stores/sesion'
import GestorFotoTaller from '../components/GestorFotoTaller.vue'
import { ETIQUETA_VERIFICACION, pestanasArtesano } from '../tipos'

const WHATSAPP_VALIDO = /^[0-9]{10,15}$/
const CP_VALIDO = /^[0-9]{5}$/

const sesion = useSesionStore()
const taller = ref<MiTaller | null>(null)
const comunidades = ref<Comunidad[]>([])

const estadoTaller = computed<EstadoVerificacion | null>(
  () => taller.value?.estado_verificacion ?? sesion.usuario?.productor?.estado_verificacion ?? null,
)
const pestanas = computed(() => pestanasArtesano(estadoTaller.value))

const cargando = ref(true)
const errorCarga = ref<unknown>(null)
const guardando = ref(false)
const errorGuardar = ref<unknown>(null)
const aviso = ref('')

const panelAbierto = ref(false)
const formEdicion = ref<HTMLFormElement | null>(null)

const subiendoFoto = ref(false)
const eliminandoFoto = ref(false)
const confirmandoQuitarFoto = ref(false)
const errorFoto = ref<unknown>(null)
const avisoFoto = ref('')
const vistaPreviaFoto = ref<string | null>(null)

const nombreTaller = ref('')
const comunidadId = ref<number | ''>('')
const whatsapp = ref('')
const direccionTaller = ref('')
const cpTaller = ref('')
const biografia = ref('')

const MENSAJE_ESTADO: Record<EstadoVerificacion, string> = {
  pendiente:
    'Tu taller está pendiente de aprobación. Puedes preparar tus productos y entregas, pero aún no salen en el catálogo público.',
  aprobado: 'Tu taller está aprobado y tus productos activos son visibles en el catálogo público.',
  rechazado:
    'Tu solicitud fue rechazada. Al editar y guardar los datos de tu taller volverá a revisión para ser evaluado nuevamente.',
}

const claseEstado = computed(() => {
  if (!taller.value) return ''
  if (taller.value.estado_verificacion === 'aprobado') return 'estado--aprobado'
  if (taller.value.estado_verificacion === 'rechazado') return 'estado--rechazado'
  return 'estado--pendiente'
})

const comunidadFormateada = computed(() => {
  if (!taller.value) return ''
  const { nombre, municipio, region } = taller.value.comunidad
  const lugar = municipio && municipio !== nombre ? `${nombre}, ${municipio}` : nombre
  return `${lugar} · ${region}`
})

// Un taller aprobado vuelve a revisión en la API si cambia el nombre o la comunidad
const volveraARevision = computed(() => {
  if (!taller.value || taller.value.estado_verificacion !== 'aprobado') return false
  const nombreCambiado = nombreTaller.value.trim() !== taller.value.nombre_taller
  const comunidadCambiada =
    comunidadId.value !== '' && Number(comunidadId.value) !== taller.value.comunidad.id
  return nombreCambiado || comunidadCambiada
})

function limpiarVistaPrevia() {
  if (vistaPreviaFoto.value) {
    URL.revokeObjectURL(vistaPreviaFoto.value)
    vistaPreviaFoto.value = null
  }
}

function llenarFormulario(datos: MiTaller) {
  nombreTaller.value = datos.nombre_taller
  comunidadId.value = datos.comunidad.id
  whatsapp.value = datos.whatsapp
  direccionTaller.value = datos.direccion_taller
  cpTaller.value = datos.cp_taller
  biografia.value = datos.biografia ?? ''
}

function abrirEdicion() {
  if (!taller.value) return
  llenarFormulario(taller.value)
  errorGuardar.value = null
  errorFoto.value = null
  avisoFoto.value = ''
  aviso.value = ''
  panelAbierto.value = true
}

function alCerrarPanel() {
  errorGuardar.value = null
  errorFoto.value = null
  avisoFoto.value = ''
  if (taller.value) llenarFormulario(taller.value)
}

function cerrarPanel() {
  if (guardando.value || subiendoFoto.value || eliminandoFoto.value || confirmandoQuitarFoto.value) {
    return
  }
  panelAbierto.value = false
  alCerrarPanel()
}

function enviarEdicion() {
  formEdicion.value?.requestSubmit()
}

async function cargar() {
  cargando.value = true
  errorCarga.value = null
  try {
    const listaComunidades = await get<Comunidad[]>('/comunidades')
    comunidades.value = listaComunidades

    if (sesion.tieneTaller) {
      try {
        const datosTaller = await get<MiTaller>('/mi-taller')
        taller.value = datosTaller
        llenarFormulario(datosTaller)
        // Sincroniza el perfil si el estado o nombre del taller cambió desde administración
        if (
          sesion.usuario?.productor?.estado_verificacion !== datosTaller.estado_verificacion ||
          sesion.usuario?.productor?.nombre_taller !== datosTaller.nombre_taller
        ) {
          void sesion.cargarPerfil().catch(() => {})
        }
      } catch (err) {
        // 403 indica que la cuenta aún no tiene taller; no es un fallo de carga
        if (err instanceof ErrorApi && err.status === 403) {
          taller.value = null
          if (sesion.tieneTaller) void sesion.cargarPerfil().catch(() => {})
        } else {
          throw err
        }
      }
    } else {
      taller.value = null
    }
  } catch (err) {
    errorCarga.value = err
  } finally {
    cargando.value = false
  }
}

function construirEntrada(): TallerEntrada | null {
  const nombre = nombreTaller.value.trim()
  const numeroWhatsapp = whatsapp.value.trim()
  const direccion = direccionTaller.value.trim()
  const cp = cpTaller.value.trim()

  if (!nombre) {
    errorGuardar.value = 'El nombre del taller es obligatorio.'
    return null
  }
  if (nombre.length > 120) {
    errorGuardar.value = 'El nombre del taller no puede pasar de 120 caracteres.'
    return null
  }
  if (comunidadId.value === '') {
    errorGuardar.value = 'Selecciona una comunidad.'
    return null
  }
  if (!WHATSAPP_VALIDO.test(numeroWhatsapp)) {
    errorGuardar.value = 'El WhatsApp debe tener solo dígitos con lada (10 a 15 dígitos).'
    return null
  }
  if (!direccion) {
    errorGuardar.value = 'La dirección del taller es obligatoria.'
    return null
  }
  if (!CP_VALIDO.test(cp)) {
    errorGuardar.value = 'El código postal debe tener exactamente 5 dígitos.'
    return null
  }

  // No se envía foto_url para evitar que PUT /mi-taller borre la foto almacenada en Storage
  return {
    comunidad_id: Number(comunidadId.value),
    nombre_taller: nombre,
    whatsapp: numeroWhatsapp,
    direccion_taller: direccion,
    cp_taller: cp,
    biografia: biografia.value.trim() || null,
  }
}

async function guardar() {
  if (guardando.value) return
  errorGuardar.value = null
  aviso.value = ''

  const cuerpo = construirEntrada()
  if (!cuerpo) return

  guardando.value = true
  try {
    if (taller.value) {
      const estadoAnterior = taller.value.estado_verificacion
      const actualizado = await put<MiTallerActualizado>('/mi-taller', cuerpo)
      taller.value = actualizado
      llenarFormulario(actualizado)
      // Refresca el perfil para mantener sincronizado el nombre y estado del taller en el menú global
      await sesion.cargarPerfil()
      panelAbierto.value = false
      if (actualizado.volvio_a_revision) {
        aviso.value =
          estadoAnterior === 'rechazado'
            ? 'Cambios guardados. Tu taller volvió a revisión para ser evaluado nuevamente.'
            : 'Tu taller volvió a revisión porque cambiaste el nombre o la comunidad.'
      } else {
        aviso.value = 'Cambios guardados.'
      }
    } else {
      const creado = await post<MiTaller>('/mi-taller', cuerpo)
      taller.value = creado
      llenarFormulario(creado)
      // Habilita sesion.tieneTaller para desbloquear Productos y Entregas mientras está pendiente
      await sesion.cargarPerfil()
      aviso.value =
        'Taller registrado. Quedará pendiente de aprobación antes de mostrarse en el catálogo.'
    }
  } catch (err) {
    errorGuardar.value = err
  } finally {
    guardando.value = false
  }
}

async function subirFoto(archivo: File) {
  if (!taller.value || subiendoFoto.value || eliminandoFoto.value) return
  errorFoto.value = null
  avisoFoto.value = ''
  limpiarVistaPrevia()
  vistaPreviaFoto.value = URL.createObjectURL(archivo)
  subiendoFoto.value = true

  try {
    const formulario = new FormData()
    // La API exige el archivo en el campo 'foto' y no regresa el taller a revisión
    formulario.append('foto', archivo)
    const actualizado = await enviarFormulario<MiTaller>('/mi-taller/foto', formulario)
    taller.value = actualizado
    avisoFoto.value = 'Foto del taller actualizada.'
  } catch (err) {
    errorFoto.value = err
  } finally {
    subiendoFoto.value = false
    limpiarVistaPrevia()
  }
}

function alErrorValidacionFoto(mensaje: string) {
  errorFoto.value = mensaje
  avisoFoto.value = ''
}

function solicitarQuitarFoto() {
  if (!taller.value?.foto_url || subiendoFoto.value || eliminandoFoto.value) return
  errorFoto.value = null
  avisoFoto.value = ''
  confirmandoQuitarFoto.value = true
}

async function confirmarQuitarFoto() {
  if (!taller.value || eliminandoFoto.value) return
  eliminandoFoto.value = true
  errorFoto.value = null
  avisoFoto.value = ''

  try {
    await del('/mi-taller/foto')
    taller.value = { ...taller.value, foto_url: null }
    avisoFoto.value = 'Foto del taller eliminada.'
    confirmandoQuitarFoto.value = false
  } catch (err) {
    if (err instanceof ErrorApi && err.status === 404 && taller.value) {
      taller.value = { ...taller.value, foto_url: null }
    }
    errorFoto.value = err
    confirmandoQuitarFoto.value = false
  } finally {
    eliminandoFoto.value = false
  }
}

onMounted(cargar)
onBeforeUnmount(limpiarVistaPrevia)
</script>

<template>
  <LayoutPanel
    antetitulo="Panel del artesano"
    :titulo="taller ? 'Mi taller' : 'Abrir mi taller'"
    :descripcion="
      taller
        ? 'Consulta el estado de verificación y mantén actualizados los datos y foto de tu taller.'
        : 'Registra tu taller para publicar artesanías y gestionar pedidos.'
    "
    :pestanas="pestanas"
    etiqueta-pestanas="Secciones del taller"
  >
    <template v-if="!cargando && !errorCarga && taller" #acciones>
      <BotonBase variante="comprar" @click="abrirEdicion">Editar</BotonBase>
    </template>

    <EstadoCarga v-if="cargando" />
    <MensajeError v-else-if="errorCarga" :error="errorCarga" reintentable @reintentar="cargar" />

    <div v-else-if="!taller && sesion.esEvaluador" class="vacio">
      <p>Las cuentas con rol de evaluador no pueden registrar un taller.</p>
    </div>

    <div v-else-if="!taller && comunidades.length === 0" class="vacio">
      <p>No hay comunidades registradas todavía para asociar tu taller.</p>
    </div>

    <div v-else class="contenido-taller">
      <article v-if="taller" class="estado" :class="claseEstado">
        <div class="estado__cabecera">
          <span class="insignia">{{ ETIQUETA_VERIFICACION[taller.estado_verificacion] }}</span>
          <span class="estado__fecha">Registrado el {{ formatearFecha(taller.created_at) }}</span>
        </div>
        <p class="estado__texto">{{ MENSAJE_ESTADO[taller.estado_verificacion] }}</p>
        <p
          v-if="taller.estado_verificacion === 'rechazado' && taller.motivo_rechazo"
          class="estado__motivo"
        >
          <strong>Motivo del rechazo:</strong> {{ taller.motivo_rechazo }}
        </p>
      </article>

      <article v-else class="estado estado--pendiente">
        <div class="estado__cabecera">
          <span class="insignia">Paso inicial</span>
        </div>
        <p class="estado__texto">
          Al registrar tu taller quedará pendiente de aprobación por un administrador. Mientras
          esperas aprobación podrás preparar tus productos y entregas.
        </p>
      </article>

      <p v-if="aviso" class="aviso" role="status">{{ aviso }}</p>

      <article v-if="taller" class="ficha" aria-label="Datos del taller">
        <div class="ficha__cabecera">
          <div>
            <h2 class="ficha__nombre">{{ taller.nombre_taller }}</h2>
            <p class="ficha__comunidad">{{ comunidadFormateada }}</p>
          </div>
        </div>

        <GestorFotoTaller
          :foto-url="taller.foto_url"
          :nombre-taller="taller.nombre_taller"
          :subiendo="subiendoFoto"
          :eliminando="eliminandoFoto"
          :error="!panelAbierto ? errorFoto : null"
          :aviso="!panelAbierto ? avisoFoto : ''"
          :vista-previa="vistaPreviaFoto"
          @seleccionar="subirFoto"
          @error-validacion="alErrorValidacionFoto"
          @solicitar-quitar="solicitarQuitarFoto"
        />

        <dl class="ficha__datos">
          <div class="ficha__dato">
            <dt>Comunidad</dt>
            <dd>{{ comunidadFormateada }}</dd>
          </div>
          <div class="ficha__dato">
            <dt>WhatsApp</dt>
            <dd>{{ taller.whatsapp }}</dd>
          </div>
          <div class="ficha__dato">
            <dt>Dirección</dt>
            <dd>{{ taller.direccion_taller }}</dd>
          </div>
          <div class="ficha__dato">
            <dt>Código postal</dt>
            <dd>{{ taller.cp_taller }}</dd>
          </div>
          <div class="ficha__dato ficha__dato--ancho">
            <dt>Historia del taller</dt>
            <dd>{{ taller.biografia || 'Sin historia registrada todavía.' }}</dd>
          </div>
        </dl>
      </article>

      <form v-else class="tarjeta-form" novalidate @submit.prevent="guardar">
        <h2 class="tarjeta-form__titulo">Datos del taller</h2>

        <div class="rejilla">
          <div class="campo campo--ancho">
            <label for="alta_nombre" class="campo__etiqueta">Nombre del taller *</label>
            <input
              id="alta_nombre"
              v-model="nombreTaller"
              type="text"
              maxlength="120"
              required
              placeholder="Ej. Barro Negro Doña Catalina"
              class="campo__input"
            />
          </div>

          <div class="campo">
            <label for="alta_comunidad" class="campo__etiqueta">Comunidad *</label>
            <select id="alta_comunidad" v-model="comunidadId" required class="campo__input">
              <option disabled value="">Selecciona una comunidad</option>
              <option v-for="comunidad in comunidades" :key="comunidad.id" :value="comunidad.id">
                {{ comunidad.nombre }} ({{ comunidad.region }})
              </option>
            </select>
          </div>

          <div class="campo">
            <label for="alta_whatsapp" class="campo__etiqueta">
              WhatsApp (solo dígitos con lada) *
            </label>
            <input
              id="alta_whatsapp"
              v-model="whatsapp"
              type="tel"
              inputmode="numeric"
              minlength="10"
              maxlength="15"
              required
              placeholder="529511234567"
              class="campo__input"
            />
          </div>

          <div class="campo">
            <label for="alta_direccion" class="campo__etiqueta">Dirección del taller *</label>
            <input
              id="alta_direccion"
              v-model="direccionTaller"
              type="text"
              required
              placeholder="Calle, número y referencia"
              class="campo__input"
            />
          </div>

          <div class="campo">
            <label for="alta_cp" class="campo__etiqueta">Código postal *</label>
            <input
              id="alta_cp"
              v-model="cpTaller"
              type="text"
              inputmode="numeric"
              minlength="5"
              maxlength="5"
              required
              placeholder="71256"
              class="campo__input"
            />
          </div>

          <div class="campo campo--ancho">
            <label for="alta_biografia" class="campo__etiqueta">
              Historia / biografía (opcional)
            </label>
            <textarea
              id="alta_biografia"
              v-model="biografia"
              rows="3"
              placeholder="Cuenta brevemente sobre tu oficio, técnicas y tradición familiar."
              class="campo__input campo__textarea"
            />
          </div>
        </div>

        <p class="nota-foto">Podrás subir la foto de tu taller justo después de registrarlo.</p>

        <MensajeError v-if="errorGuardar" :error="errorGuardar" />

        <div class="acciones">
          <BotonBase type="submit" variante="comprar" grande :cargando="guardando">
            Registrar taller
          </BotonBase>
        </div>
      </form>
    </div>

    <PanelLateral
      v-model:abierto="panelAbierto"
      titulo="Editar taller"
      descripcion="Actualiza los datos o la fotografía de tu taller."
      :bloqueado="guardando || subiendoFoto || eliminandoFoto || confirmandoQuitarFoto"
      @cerrar="alCerrarPanel"
    >
      <div v-if="taller" class="panel-contenido">
        <form ref="formEdicion" class="formulario-panel" novalidate @submit.prevent="guardar">
          <div class="rejilla">
            <div class="campo campo--ancho">
              <label for="edit_nombre" class="campo__etiqueta">Nombre del taller *</label>
              <input
                id="edit_nombre"
                v-model="nombreTaller"
                type="text"
                maxlength="120"
                required
                placeholder="Ej. Barro Negro Doña Catalina"
                class="campo__input"
              />
            </div>

            <div class="campo campo--ancho">
              <label for="edit_comunidad" class="campo__etiqueta">Comunidad *</label>
              <select id="edit_comunidad" v-model="comunidadId" required class="campo__input">
                <option disabled value="">Selecciona una comunidad</option>
                <option v-for="comunidad in comunidades" :key="comunidad.id" :value="comunidad.id">
                  {{ comunidad.nombre }} ({{ comunidad.region }})
                </option>
              </select>
            </div>

            <div class="campo">
              <label for="edit_whatsapp" class="campo__etiqueta">
                WhatsApp (solo dígitos con lada) *
              </label>
              <input
                id="edit_whatsapp"
                v-model="whatsapp"
                type="tel"
                inputmode="numeric"
                minlength="10"
                maxlength="15"
                required
                placeholder="529511234567"
                class="campo__input"
              />
            </div>

            <div class="campo">
              <label for="edit_cp" class="campo__etiqueta">Código postal *</label>
              <input
                id="edit_cp"
                v-model="cpTaller"
                type="text"
                inputmode="numeric"
                minlength="5"
                maxlength="5"
                required
                placeholder="71256"
                class="campo__input"
              />
            </div>

            <div class="campo campo--ancho">
              <label for="edit_direccion" class="campo__etiqueta">Dirección del taller *</label>
              <input
                id="edit_direccion"
                v-model="direccionTaller"
                type="text"
                required
                placeholder="Calle, número y referencia"
                class="campo__input"
              />
            </div>

            <div class="campo campo--ancho">
              <label for="edit_biografia" class="campo__etiqueta">
                Historia / biografía (opcional)
              </label>
              <textarea
                id="edit_biografia"
                v-model="biografia"
                rows="3"
                placeholder="Cuenta brevemente sobre tu oficio, técnicas y tradición familiar."
                class="campo__input campo__textarea"
              />
            </div>
          </div>

          <p v-if="volveraARevision" class="aviso-preventivo" role="alert">
            Tu taller volverá a revisión. Al cambiar el nombre o la comunidad, tus productos dejarán
            de aparecer en el catálogo hasta que sea aprobado nuevamente.
          </p>

          <MensajeError v-if="errorGuardar" :error="errorGuardar" />
        </form>

        <GestorFotoTaller
          compacto
          :foto-url="taller.foto_url"
          :nombre-taller="taller.nombre_taller"
          :subiendo="subiendoFoto"
          :eliminando="eliminandoFoto"
          :error="panelAbierto ? errorFoto : null"
          :aviso="panelAbierto ? avisoFoto : ''"
          :vista-previa="vistaPreviaFoto"
          @seleccionar="subirFoto"
          @error-validacion="alErrorValidacionFoto"
          @solicitar-quitar="solicitarQuitarFoto"
        />
      </div>

      <template #pie>
        <BotonBase
          variante="secundario"
          :disabled="guardando || subiendoFoto || eliminandoFoto"
          @click="cerrarPanel"
        >
          Cancelar
        </BotonBase>
        <BotonBase
          variante="comprar"
          :cargando="guardando"
          :disabled="subiendoFoto || eliminandoFoto"
          @click="enviarEdicion"
        >
          Guardar cambios
        </BotonBase>
      </template>
    </PanelLateral>

    <DialogoConfirmar
      :abierto="confirmandoQuitarFoto"
      titulo="¿Quitar foto del taller?"
      mensaje="La fotografía se eliminará del perfil de tu taller. Puedes subir otra cuando quieras."
      texto-confirmar="Quitar foto"
      peligroso
      :cargando="eliminandoFoto"
      @confirmar="confirmarQuitarFoto"
      @cancelar="confirmandoQuitarFoto = false"
    />
  </LayoutPanel>
</template>

<style scoped>
.contenido-taller {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
}

.vacio {
  padding: var(--space-6) var(--space-4);
  border: var(--borde-fino) dashed var(--color-linea);
  border-radius: var(--radius-control);
  background: var(--color-superficie);
  color: var(--color-texto-secundario);
  text-align: center;
}

.estado {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-4);
  border: var(--borde-fino) solid var(--color-linea);
  border-radius: var(--radius-control);
  background: var(--color-superficie);
}

.estado--pendiente {
  background: var(--color-suave);
}

.estado--aprobado {
  background: var(--color-etiqueta-fondo);
  color: var(--color-etiqueta-texto);
}

.estado--rechazado {
  border-color: var(--color-error);
  background: var(--color-error-fondo);
}

.estado__cabecera {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-2);
}

.insignia {
  display: inline-block;
  padding: var(--space-1) var(--space-3);
  border-radius: var(--radius-pildora);
  background: var(--color-superficie);
  color: var(--color-texto);
  font-size: var(--texto-xs);
  font-weight: 600;
}

.estado__fecha {
  font-size: var(--texto-xs);
  color: var(--color-texto-secundario);
}

.estado__texto {
  font-size: var(--texto-sm);
}

.estado__motivo {
  padding: var(--space-3);
  border: var(--borde-fino) solid var(--color-error);
  border-radius: var(--radius-control);
  background: var(--color-superficie);
  color: var(--color-texto);
  font-size: var(--texto-sm);
}

.ficha {
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  padding: var(--space-5);
  border: var(--borde-fino) solid var(--color-linea);
  border-radius: var(--radius-control);
  background: var(--color-superficie);
}

.ficha__cabecera {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-start;
  gap: var(--space-3);
}

.ficha__nombre {
  font-size: var(--texto-xl);
}

.ficha__comunidad {
  margin-top: var(--space-1);
  color: var(--color-texto-secundario);
  font-size: var(--texto-sm);
  font-weight: 600;
}

.ficha__datos {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-4);
  margin: 0;
  padding-top: var(--space-4);
  border-top: var(--borde-fino) solid var(--color-linea);
}

.ficha__dato {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
}

.ficha__dato--ancho {
  grid-column: 1 / -1;
}

.ficha__dato dt {
  color: var(--color-texto-secundario);
  font-size: var(--texto-xs);
  font-weight: 600;
  letter-spacing: var(--espaciado-mayusculas);
  text-transform: uppercase;
}

.ficha__dato dd {
  overflow-wrap: break-word;
}

.tarjeta-form {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  padding: var(--space-5);
  border: var(--borde-fino) solid var(--color-linea);
  border-radius: var(--radius-control);
  background: var(--color-superficie);
}

.tarjeta-form__titulo {
  font-size: var(--texto-xl);
}

.panel-contenido,
.formulario-panel {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.rejilla {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-4);
}

.campo {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
}

.campo--ancho {
  grid-column: 1 / -1;
}

.campo__etiqueta {
  font-size: var(--texto-sm);
  font-weight: 600;
}

.campo__input {
  width: 100%;
  min-width: 0;
  min-height: var(--alto-control);
  padding: var(--space-2) var(--space-3);
  border: var(--borde-fino) solid var(--color-linea);
  border-radius: var(--radius-control);
  background: var(--color-fondo);
  font-size: var(--texto-base);
}

.panel-contenido .campo__input {
  background: var(--color-superficie);
}

.campo__textarea {
  min-height: calc(var(--space-7) + var(--space-5));
  resize: vertical;
}

.nota-foto {
  color: var(--color-texto-secundario);
  font-size: var(--texto-sm);
}

.aviso {
  padding: var(--space-3) var(--space-4);
  border: var(--borde-fino) solid var(--color-linea);
  border-radius: var(--radius-control);
  background: var(--color-etiqueta-fondo);
  color: var(--color-etiqueta-texto);
  font-size: var(--texto-sm);
  font-weight: 600;
}

.aviso-preventivo {
  padding: var(--space-3) var(--space-4);
  border: var(--borde-fino) solid var(--color-error);
  border-radius: var(--radius-control);
  background: var(--color-error-fondo);
  color: var(--color-texto);
  font-size: var(--texto-sm);
  font-weight: 600;
}

.acciones {
  display: flex;
  justify-content: flex-start;
}

@media (max-width: 40rem) {
  .ficha,
  .tarjeta-form {
    padding: var(--space-4);
  }

  .ficha__datos,
  .rejilla {
    grid-template-columns: 1fr;
  }
}
</style>
