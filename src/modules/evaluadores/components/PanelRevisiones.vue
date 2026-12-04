<script setup lang="ts">
import { ref, watch } from 'vue'
import { get } from '@/shared/api/cliente'
import type { EstadoVerificacion, RevisionTaller, UsuarioAdmin } from '@/shared/api/tipos'
import EstadoCarga from '@/shared/components/EstadoCarga.vue'
import MensajeError from '@/shared/components/MensajeError.vue'
import PanelLateral from '@/shared/components/PanelLateral.vue'
import { formatearFecha } from '@/shared/utils/formato'

const props = defineProps<{ evaluador: UsuarioAdmin | null }>()
const abierto = defineModel<boolean>('abierto', { required: true })

const ETIQUETA_ESTADO: Record<EstadoVerificacion, string> = {
  pendiente: 'Pendiente',
  aprobado: 'Aprobado',
  rechazado: 'Rechazado',
}

const revisiones = ref<RevisionTaller[]>([])
const cargando = ref(false)
const error = ref<unknown>(null)

async function cargar() {
  const evaluador = props.evaluador
  if (!evaluador) return
  cargando.value = true
  error.value = null
  revisiones.value = []
  try {
    const datos = await get<RevisionTaller[]>(`/admin/usuarios/${evaluador.id}/revisiones`)
    // Si mientras tanto se abrió otro evaluador, esta respuesta ya no aplica
    if (props.evaluador?.id === evaluador.id) revisiones.value = datos
  } catch (err) {
    if (props.evaluador?.id === evaluador.id) error.value = err
  } finally {
    if (props.evaluador?.id === evaluador.id) cargando.value = false
  }
}

// Carga las revisiones cada vez que se abre el panel o cambia el evaluador
watch(
  () => [abierto.value, props.evaluador?.id] as const,
  ([estaAbierto, id]) => {
    if (estaAbierto && id !== undefined) void cargar()
  },
  { immediate: true },
)
</script>

<template>
  <PanelLateral
    v-model:abierto="abierto"
    :titulo="evaluador ? `Revisiones de ${evaluador.nombre}` : 'Revisiones'"
    :descripcion="evaluador?.email"
  >
    <EstadoCarga v-if="cargando" texto="Cargando talleres revisados…" />

    <MensajeError v-else-if="error" :error="error" reintentable @reintentar="cargar" />

    <p v-else-if="revisiones.length === 0" class="revisiones__vacio">
      Todavía no tiene talleres revisados.
    </p>

    <template v-else>
      <p class="revisiones__resumen">
        {{ revisiones.length }}
        {{ revisiones.length === 1 ? 'taller revisado' : 'talleres revisados' }}
      </p>
      <ul class="revisiones">
        <li v-for="revision in revisiones" :key="revision.id" class="revision">
          <div class="revision__textos">
            <p class="revision__nombre">{{ revision.nombre_taller }}</p>
            <p class="revision__fecha">
              <time :datetime="revision.revisado_en">
                {{ formatearFecha(revision.revisado_en) }}
              </time>
            </p>
          </div>
          <span class="revision__estado" :class="`revision__estado--${revision.estado_verificacion}`">
            {{ ETIQUETA_ESTADO[revision.estado_verificacion] }}
          </span>
        </li>
      </ul>
    </template>
  </PanelLateral>
</template>

<style scoped>
.revisiones__vacio {
  padding: var(--space-6) 0;
  color: var(--color-texto-secundario);
  text-align: center;
}

.revisiones__resumen {
  margin-bottom: var(--space-3);
  color: var(--color-texto-secundario);
  font-size: var(--texto-sm);
}

.revisiones {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.revision {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  border: var(--borde-fino) solid var(--color-linea);
  border-radius: var(--radius-control);
  background: var(--color-superficie);
}

.revision__textos {
  min-width: 0;
}

.revision__nombre {
  font-weight: 600;
  overflow-wrap: anywhere;
}

.revision__fecha {
  color: var(--color-texto-secundario);
  font-size: var(--texto-xs);
}

.revision__estado {
  flex: none;
  padding: 2px var(--space-2);
  border-radius: var(--radius-pildora);
  font-size: var(--texto-2xs);
  font-weight: 700;
  text-transform: uppercase;
}

.revision__estado--pendiente {
  background: var(--color-etiqueta-fondo);
  color: var(--color-etiqueta-texto);
}

.revision__estado--aprobado {
  background: var(--color-suave);
  color: var(--color-whatsapp);
}

.revision__estado--rechazado {
  background: var(--color-error-fondo);
  color: var(--color-error);
}
</style>
