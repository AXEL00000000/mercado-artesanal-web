<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { patch } from '@/shared/api/cliente'
import type { RolAsignable, UsuarioAdmin } from '@/shared/api/tipos'
import BotonBase from '@/shared/components/BotonBase.vue'
import DialogoConfirmar from '@/shared/components/DialogoConfirmar.vue'
import EstadoCarga from '@/shared/components/EstadoCarga.vue'
import LayoutPanel from '@/shared/components/LayoutPanel.vue'
import MensajeError from '@/shared/components/MensajeError.vue'
import { formatearFecha } from '@/shared/utils/formato'
import { usePestanasAdmin } from '@/modules/admin/pestanas'
import PanelRevisiones from '../components/PanelRevisiones.vue'
import { useListaUsuarios } from '../useListaUsuarios'

const MINIMO_BUSQUEDA_USUARIOS = 2

const pestanasAdmin = usePestanasAdmin()

const evaluadores = useListaUsuarios('evaluador')
const candidatos = useListaUsuarios('usuario', MINIMO_BUSQUEDA_USUARIOS)

// Cambio de rol pendiente de confirmar: 'usuario' quita el rol, 'evaluador' lo da
const cambioPendiente = ref<{ usuario: UsuarioAdmin; rol: RolAsignable } | null>(null)
const guardando = ref(false)
const accionError = ref<unknown>(null)
const mensajeExito = ref<string | null>(null)
let temporizadorAviso: ReturnType<typeof setTimeout> | undefined

// Panel lateral con los talleres que revisó el evaluador elegido
const evaluadorSeleccionado = ref<UsuarioAdmin | null>(null)
const panelAbierto = ref(false)

function abrirRevisiones(usuario: UsuarioAdmin) {
  evaluadorSeleccionado.value = usuario
  panelAbierto.value = true
}

function mostrarAviso(mensaje: string) {
  clearTimeout(temporizadorAviso)
  mensajeExito.value = mensaje
  temporizadorAviso = setTimeout(() => {
    mensajeExito.value = null
  }, 4000)
}

function solicitarCambio(usuario: UsuarioAdmin, rol: RolAsignable) {
  accionError.value = null
  cambioPendiente.value = { usuario, rol }
}

function cancelarCambio() {
  cambioPendiente.value = null
  accionError.value = null
}

async function confirmarCambio() {
  if (!cambioPendiente.value) return
  const { usuario, rol } = cambioPendiente.value
  guardando.value = true
  accionError.value = null

  try {
    await patch<UsuarioAdmin>(`/admin/usuarios/${usuario.id}/rol`, { rol })
    mostrarAviso(
      rol === 'evaluador'
        ? `${usuario.nombre} ahora es evaluador.`
        : `${usuario.nombre} ya no es evaluador.`,
    )
    cambioPendiente.value = null
    // Ambas listas cambian: el usuario pasa de una a la otra
    await Promise.all([evaluadores.cargar(), candidatos.cargar()])
  } catch (err) {
    // El diálogo sigue abierto y muestra el error de la API
    accionError.value = err
  } finally {
    guardando.value = false
  }
}

onMounted(() => {
  void evaluadores.cargar()
})

onBeforeUnmount(() => clearTimeout(temporizadorAviso))
</script>

<template>
  <LayoutPanel
    antetitulo="Administración"
    titulo="Evaluadores"
    descripcion="Da o quita el rol de evaluador. Los evaluadores pueden aprobar o rechazar talleres, pero no administrar catálogos ni otros usuarios."
    :pestanas="pestanasAdmin"
  >
    <div v-if="mensajeExito" class="evaluadores__aviso" role="status">
      {{ mensajeExito }}
    </div>

    <!-- Evaluadores actuales -->
    <section class="evaluadores__seccion" aria-labelledby="titulo-evaluadores">
      <div class="evaluadores__barra">
        <h2 id="titulo-evaluadores" class="evaluadores__subtitulo">Evaluadores</h2>
        <div class="buscador">
          <label for="buscar-evaluadores" class="solo-lectores">Buscar evaluadores</label>
          <input
            id="buscar-evaluadores"
            v-model="evaluadores.termino.value"
            type="search"
            maxlength="100"
            autocomplete="off"
            placeholder="Buscar por nombre o correo"
            class="buscador__campo"
          />
        </div>
      </div>

      <EstadoCarga v-if="evaluadores.cargando.value" texto="Cargando evaluadores…" />

      <MensajeError
        v-else-if="evaluadores.error.value"
        :error="evaluadores.error.value"
        reintentable
        @reintentar="evaluadores.cargar"
      />

      <p v-else-if="evaluadores.usuarios.value.length === 0" class="evaluadores__vacio">
        {{
          evaluadores.termino.value.trim()
            ? 'Ningún evaluador coincide con la búsqueda.'
            : 'Todavía no hay evaluadores. Agrégalos desde la sección de abajo.'
        }}
      </p>

      <div v-else class="tabla-contenedor">
        <table class="tabla">
          <thead>
            <tr>
              <th scope="col">Nombre</th>
              <th scope="col">Correo</th>
              <th scope="col">Fecha de alta</th>
              <th scope="col" class="tabla__acciones">Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="evaluador in evaluadores.usuarios.value"
              :key="evaluador.id"
              class="tabla__fila-clic"
              @click="abrirRevisiones(evaluador)"
            >
              <td>
                <button
                  type="button"
                  class="tabla__nombre"
                  :aria-label="`Ver talleres revisados por ${evaluador.nombre}`"
                  @click.stop="abrirRevisiones(evaluador)"
                >
                  {{ evaluador.nombre }}
                </button>
              </td>
              <td class="tabla__secundario">{{ evaluador.email }}</td>
              <td class="tabla__secundario">
                <time :datetime="evaluador.created_at">
                  {{ formatearFecha(evaluador.created_at) }}
                </time>
              </td>
              <td class="tabla__acciones">
                <button
                  type="button"
                  class="tabla__accion tabla__accion--peligro"
                  @click.stop="solicitarCambio(evaluador, 'usuario')"
                >
                  Quitar rol
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- Búsqueda de usuarios para darles el rol -->
    <section class="evaluadores__seccion" aria-labelledby="titulo-agregar">
      <div class="evaluadores__barra">
        <h2 id="titulo-agregar" class="evaluadores__subtitulo">Agregar evaluador</h2>
        <div class="buscador">
          <label for="buscar-usuarios" class="solo-lectores">Buscar usuarios</label>
          <input
            id="buscar-usuarios"
            v-model="candidatos.termino.value"
            type="search"
            maxlength="100"
            autocomplete="off"
            placeholder="Nombre o correo del usuario"
            class="buscador__campo"
          />
        </div>
      </div>

      <p v-if="!candidatos.busquedaActiva.value" class="evaluadores__vacio">
        Escribe al menos {{ MINIMO_BUSQUEDA_USUARIOS }} letras del nombre o del correo para buscar.
      </p>

      <EstadoCarga v-else-if="candidatos.cargando.value" texto="Buscando usuarios…" />

      <MensajeError
        v-else-if="candidatos.error.value"
        :error="candidatos.error.value"
        reintentable
        @reintentar="candidatos.cargar"
      />

      <p v-else-if="candidatos.usuarios.value.length === 0" class="evaluadores__vacio">
        Ningún usuario coincide con la búsqueda.
      </p>

      <div v-else class="tabla-contenedor">
        <table class="tabla">
          <thead>
            <tr>
              <th scope="col">Nombre</th>
              <th scope="col">Correo</th>
              <th scope="col">Fecha de alta</th>
              <th scope="col" class="tabla__acciones">Acciones</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="usuario in candidatos.usuarios.value" :key="usuario.id">
              <td class="tabla__destacado">{{ usuario.nombre }}</td>
              <td class="tabla__secundario">{{ usuario.email }}</td>
              <td class="tabla__secundario">
                <time :datetime="usuario.created_at">
                  {{ formatearFecha(usuario.created_at) }}
                </time>
              </td>
              <td class="tabla__acciones">
                <BotonBase
                  :disabled="usuario.tiene_taller"
                  @click="solicitarCambio(usuario, 'evaluador')"
                >
                  {{ usuario.tiene_taller ? 'Tiene taller' : 'Hacer evaluador' }}
                </BotonBase>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <DialogoConfirmar
      :abierto="cambioPendiente !== null"
      :titulo="
        cambioPendiente?.rol === 'evaluador' ? '¿Hacer evaluador?' : '¿Quitar el rol de evaluador?'
      "
      :texto-confirmar="cambioPendiente?.rol === 'evaluador' ? 'Hacer evaluador' : 'Quitar rol'"
      :peligroso="cambioPendiente?.rol === 'usuario'"
      :cargando="guardando"
      @confirmar="confirmarCambio"
      @cancelar="cancelarCambio"
    >
      <p>
        {{
          cambioPendiente?.rol === 'evaluador'
            ? `${cambioPendiente.usuario.nombre} podrá aprobar y rechazar talleres en Revisión de talleres.`
            : `${cambioPendiente?.usuario.nombre} dejará de poder aprobar y rechazar talleres de inmediato.`
        }}
      </p>
      <MensajeError v-if="accionError" :error="accionError" class="evaluadores__error" />
    </DialogoConfirmar>

    <PanelRevisiones v-model:abierto="panelAbierto" :evaluador="evaluadorSeleccionado" />
  </LayoutPanel>
</template>

<style scoped>
.evaluadores__aviso {
  margin-bottom: var(--space-4);
  padding: var(--space-3) var(--space-4);
  border: var(--borde-fino) solid var(--color-whatsapp);
  border-radius: var(--radius-control);
  background: var(--color-suave);
  color: var(--color-whatsapp);
  font-size: var(--texto-sm);
  font-weight: 600;
}

.evaluadores__error {
  margin-top: var(--space-3);
}

.evaluadores__seccion {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.evaluadores__seccion + .evaluadores__seccion {
  margin-top: var(--space-7);
}

.evaluadores__barra {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
}

.evaluadores__subtitulo {
  font-size: var(--texto-xl);
}

.evaluadores__vacio {
  padding: var(--space-5) var(--space-4);
  border: var(--borde-fino) dashed var(--color-linea);
  border-radius: var(--radius-control);
  color: var(--color-texto-secundario);
  font-size: var(--texto-sm);
  text-align: center;
}

.buscador {
  flex: 1;
  max-width: 22rem;
}

.buscador__campo {
  width: 100%;
  min-height: var(--alto-control);
  padding: var(--space-2) var(--space-4);
  border: var(--borde-fino) solid var(--color-linea);
  border-radius: var(--radius-pildora);
  background: var(--color-fondo);
  color: var(--color-texto);
  font-family: var(--font-texto);
  font-size: var(--texto-sm);
}

.buscador__campo:focus {
  outline: 2px solid var(--color-foco);
  outline-offset: 1px;
}

.tabla-contenedor {
  overflow-x: auto;
  border: var(--borde-fino) solid var(--color-linea);
  border-radius: var(--radius-control);
  background: var(--color-superficie);
}

.tabla {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--texto-sm);
  text-align: left;
}

.tabla th {
  padding: var(--space-3) var(--space-4);
  border-bottom: var(--borde-fino) solid var(--color-linea);
  background: var(--color-suave);
  color: var(--color-texto-secundario);
  font-weight: 600;
}

.tabla td {
  padding: var(--space-3) var(--space-4);
  border-bottom: var(--borde-fino) solid var(--color-linea);
  color: var(--color-texto);
}

.tabla tbody tr:last-child td {
  border-bottom: none;
}

.tabla__fila-clic {
  cursor: pointer;
}

.tabla__fila-clic:hover td {
  background: var(--color-suave);
}

.tabla__destacado {
  font-weight: 600;
}

.tabla__nombre {
  padding: 0;
  border: 0;
  background: none;
  color: var(--color-primario);
  font-family: var(--font-texto);
  font-size: var(--texto-sm);
  font-weight: 600;
  text-align: left;
  cursor: pointer;
}

.tabla__nombre:hover {
  text-decoration: underline;
}

.tabla__secundario {
  color: var(--color-texto-secundario);
  white-space: nowrap;
}

.tabla__acciones {
  text-align: right;
  white-space: nowrap;
}

.tabla__accion {
  padding: var(--space-1) var(--space-2);
  border: none;
  background: transparent;
  color: var(--color-primario);
  font-family: var(--font-texto);
  font-size: var(--texto-xs);
  font-weight: 600;
  cursor: pointer;
}

.tabla__accion:hover {
  text-decoration: underline;
}

.tabla__accion--peligro {
  color: var(--color-error);
}

@media (max-width: 40rem) {
  .buscador {
    max-width: none;
    flex-basis: 100%;
  }
}
</style>
