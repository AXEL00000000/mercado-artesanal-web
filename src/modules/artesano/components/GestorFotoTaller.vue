<script setup lang="ts">
import { computed, ref } from 'vue'
import BotonBase from '@/shared/components/BotonBase.vue'
import MensajeError from '@/shared/components/MensajeError.vue'

// Límites impuestos por el middleware de subida multipart en la API
const FORMATOS_PERMITIDOS = new Set(['image/jpeg', 'image/png', 'image/webp'])
const MAX_PESO_BYTES = 5 * 1024 * 1024

const props = defineProps<{
  fotoUrl: string | null
  nombreTaller: string
  subiendo: boolean
  eliminando: boolean
  error?: unknown
  aviso?: string
  vistaPrevia?: string | null
  compacto?: boolean
}>()

const emit = defineEmits<{
  seleccionar: [archivo: File]
  errorValidacion: [mensaje: string]
  solicitarQuitar: []
}>()

const inputArchivo = ref<HTMLInputElement | null>(null)

const imagenMostrada = computed(() => props.vistaPrevia || props.fotoUrl)
const inicialTaller = computed(() => props.nombreTaller.trim().charAt(0).toUpperCase() || '?')

function abrirSelector() {
  inputArchivo.value?.click()
}

function alElegirArchivo(evento: Event) {
  const input = evento.target as HTMLInputElement
  const archivo = input.files?.[0]
  if (!archivo) return

  if (!FORMATOS_PERMITIDOS.has(archivo.type)) {
    emit('errorValidacion', 'Formato no válido. Usa una imagen JPG, PNG o WebP.')
    input.value = ''
    return
  }

  if (archivo.size === 0) {
    emit('errorValidacion', 'El archivo seleccionado está vacío.')
    input.value = ''
    return
  }

  if (archivo.size > MAX_PESO_BYTES) {
    emit('errorValidacion', 'La imagen supera el límite de 5 MB.')
    input.value = ''
    return
  }

  emit('seleccionar', archivo)
  input.value = ''
}
</script>

<template>
  <section
    class="foto-taller"
    :class="{ 'foto-taller--compacto': compacto }"
    aria-label="Foto del taller"
  >
    <div class="foto-taller__cuerpo">
      <div class="foto-taller__marco">
        <img v-if="imagenMostrada" :src="imagenMostrada" :alt="`Foto de ${nombreTaller}`" />
        <span v-else class="foto-taller__inicial" aria-hidden="true">{{ inicialTaller }}</span>
      </div>

      <div class="foto-taller__contenido">
        <h3 class="foto-taller__titulo">Foto del taller</h3>
        <p class="foto-taller__ayuda">
          JPG, PNG o WebP, máximo 5 MB. Cambiar la foto no envía el taller a revisión.
        </p>

        <div class="foto-taller__acciones">
          <input
            ref="inputArchivo"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            class="solo-lectores"
            @change="alElegirArchivo"
          />
          <BotonBase
            variante="secundario"
            :cargando="subiendo"
            :disabled="eliminando"
            @click="abrirSelector"
          >
            {{ fotoUrl ? 'Cambiar foto' : 'Subir foto' }}
          </BotonBase>
          <BotonBase
            v-if="fotoUrl"
            variante="peligro"
            :cargando="eliminando"
            :disabled="subiendo"
            @click="emit('solicitarQuitar')"
          >
            Quitar foto
          </BotonBase>
        </div>
      </div>
    </div>

    <MensajeError v-if="error" :error="error" />
    <p v-if="aviso" class="foto-taller__aviso" role="status">{{ aviso }}</p>
  </section>
</template>

<style scoped>
.foto-taller {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-4);
  border: var(--borde-fino) solid var(--color-linea);
  border-radius: var(--radius-control);
  background: var(--color-fondo);
}

.foto-taller--compacto {
  background: var(--color-superficie);
}

.foto-taller__cuerpo {
  display: flex;
  align-items: center;
  gap: var(--space-4);
}

.foto-taller--compacto .foto-taller__cuerpo {
  flex-direction: column;
  align-items: flex-start;
}

.foto-taller__marco {
  flex-shrink: 0;
  width: calc(var(--space-7) + var(--space-5));
  height: calc(var(--space-7) + var(--space-5));
  overflow: hidden;
  border: var(--borde-fino) solid var(--color-linea);
  border-radius: var(--radius-foto);
  background: var(--color-suave);
}

.foto-taller__marco img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.foto-taller__inicial {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  background: var(--color-etiqueta-fondo);
  color: var(--color-etiqueta-texto);
  font-family: var(--font-titulos);
  font-size: var(--texto-2xl);
  font-weight: 700;
}

.foto-taller__contenido {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  min-width: 0;
}

.foto-taller__titulo {
  font-size: var(--texto-base);
}

.foto-taller__ayuda {
  color: var(--color-texto-secundario);
  font-size: var(--texto-sm);
}

.foto-taller__acciones {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
  margin-top: var(--space-1);
}

.foto-taller__aviso {
  padding: var(--space-2) var(--space-3);
  border: var(--borde-fino) solid var(--color-linea);
  border-radius: var(--radius-control);
  background: var(--color-etiqueta-fondo);
  color: var(--color-etiqueta-texto);
  font-size: var(--texto-sm);
  font-weight: 600;
}

@media (max-width: 40rem) {
  .foto-taller__cuerpo {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
