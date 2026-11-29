<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { get } from '@/shared/api/cliente'
import type { Comunidad, PaginaProductos, Taller } from '@/shared/api/tipos'
import BotonBase from '@/shared/components/BotonBase.vue'
import EstadoCarga from '@/shared/components/EstadoCarga.vue'
import MensajeError from '@/shared/components/MensajeError.vue'

const route = useRoute()
const router = useRouter()

const talleres = ref<Taller[]>([])
const comunidades = ref<Comunidad[]>([])
const cargando = ref(true)
const error = ref<unknown>(null)
const fotosDeProductos = ref<Record<number, string | null>>({})

function comunidadDeLaRuta(): number | '' {
  const valor = Number(route.query.comunidad)
  return Number.isInteger(valor) && valor > 0 ? valor : ''
}

const comunidadSeleccionada = ref<number | ''>(comunidadDeLaRuta())

const comunidadesConTalleres = computed(() =>
  comunidades.value.filter((c) => (c.total_productores ?? 0) > 0),
)

const comunidadFueraDeLista = computed(
  () =>
    comunidadSeleccionada.value !== '' &&
    comunidades.value.length > 0 &&
    !comunidadesConTalleres.value.some((c) => c.id === comunidadSeleccionada.value),
)

const nombreComunidad = computed(
  () => comunidades.value.find((c) => c.id === comunidadSeleccionada.value)?.nombre,
)

const textoTotal = computed(() => {
  const n = talleres.value.length
  return `${n} ${n === 1 ? 'taller' : 'talleres'}`
})

function textoPiezas(total: number) {
  return `${total} ${total === 1 ? 'pieza' : 'piezas'}`
}

function imagenDe(taller: Taller): string | null {
  return taller.foto_url ?? fotosDeProductos.value[taller.id] ?? null
}

async function cargarFotosDeProductos(lista: Taller[]) {
  const pendientes = lista.filter((t) => !t.foto_url && !(t.id in fotosDeProductos.value))
  await Promise.all(
    pendientes.map(async (taller) => {
      try {
        const { productos } = await get<PaginaProductos>('/productos', {
          productor: taller.id,
          limite: 1,
        })
        fotosDeProductos.value[taller.id] = productos[0]?.imagen ?? null
      } catch {
        fotosDeProductos.value[taller.id] = null
      }
    }),
  )
}

function inicial(nombre: string) {
  return nombre.trim().charAt(0).toUpperCase()
}

async function cargarComunidades() {
  try {
    comunidades.value = await get<Comunidad[]>('/comunidades')
  } catch {
    comunidades.value = []
  }
}

async function cargarTalleres() {
  cargando.value = true
  error.value = null
  try {
    talleres.value = await get<Taller[]>('/productores', {
      comunidad: comunidadSeleccionada.value || undefined,
    })
    void cargarFotosDeProductos(talleres.value)
  } catch (err) {
    error.value = err
  } finally {
    cargando.value = false
  }
}

function filtrar() {
  const query = comunidadSeleccionada.value === '' ? {} : { comunidad: comunidadSeleccionada.value }
  void router.push({ query })
}

function verTodos() {
  comunidadSeleccionada.value = ''
  filtrar()
}

watch(
  () => route.query.comunidad,
  () => {
    comunidadSeleccionada.value = comunidadDeLaRuta()
    void cargarTalleres()
  },
)

onMounted(() => {
  void cargarComunidades()
  void cargarTalleres()
})
</script>

<template>
  <div class="talleres contenedor">
    <header class="talleres__encabezado">
      <div>
        <h1 class="talleres__titulo">Talleres</h1>
        <p class="talleres__descripcion" aria-live="polite">
          Talleres verificados de comunidades de Oaxaca<template v-if="!cargando && !error">
            · {{ textoTotal }}</template
          >
        </p>
      </div>

      <div class="talleres__filtro">
        <label for="filtro-comunidad-talleres" class="talleres__etiqueta">Comunidad</label>
        <select
          id="filtro-comunidad-talleres"
          v-model="comunidadSeleccionada"
          class="talleres__select"
          @change="filtrar"
        >
          <option value="">Todas las comunidades</option>
          <option v-if="comunidadFueraDeLista" :value="comunidadSeleccionada">
            {{ nombreComunidad ?? 'Comunidad sin talleres' }}
          </option>
          <option
            v-for="comunidad in comunidadesConTalleres"
            :key="comunidad.id"
            :value="comunidad.id"
          >
            {{ comunidad.nombre }}
          </option>
        </select>
      </div>
    </header>

    <EstadoCarga v-if="cargando" texto="Cargando talleres…" />

    <MensajeError v-else-if="error" :error="error" reintentable @reintentar="cargarTalleres" />

    <div v-else-if="talleres.length === 0" class="talleres__vacio">
      <h2 class="talleres__vacio-titulo">No hay talleres en esta comunidad</h2>
      <p v-if="nombreComunidad" class="talleres__vacio-texto">
        Aún no hay talleres verificados en {{ nombreComunidad }}.
      </p>
      <BotonBase variante="secundario" @click="verTodos">Ver todos los talleres</BotonBase>
    </div>

    <ul v-else class="talleres__cuadricula" aria-label="Talleres">
      <li v-for="taller in talleres" :key="taller.id">
        <RouterLink :to="{ name: 'taller', params: { id: taller.id } }" class="tarjeta-taller">
          <div class="tarjeta-taller__foto">
            <img
              v-if="imagenDe(taller)"
              :src="imagenDe(taller) ?? undefined"
              alt=""
              loading="lazy"
            />
            <span v-else class="tarjeta-taller__inicial" aria-hidden="true">
              {{ inicial(taller.nombre_taller) }}
            </span>
          </div>
          <div class="tarjeta-taller__info">
            <h2 class="tarjeta-taller__nombre">{{ taller.nombre_taller }}</h2>
            <p class="tarjeta-taller__artesano">{{ taller.artesano }}</p>
            <p class="tarjeta-taller__origen">
              {{ taller.comunidad.nombre }} · {{ taller.comunidad.region }}
            </p>
            <p class="tarjeta-taller__piezas">{{ textoPiezas(taller.total_productos) }}</p>
          </div>
        </RouterLink>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.talleres {
  padding-block: var(--space-6);
}

.talleres__encabezado {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--space-4);
  margin-bottom: var(--space-5);
}

.talleres__titulo {
  font-size: var(--texto-3xl);
}

.talleres__descripcion {
  margin-top: var(--space-2);
  color: var(--color-texto-secundario);
}

.talleres__filtro {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: min(100%, var(--ancho-menu));
}

.talleres__etiqueta {
  color: var(--color-texto-secundario);
  font-size: var(--texto-xs);
  font-weight: 600;
}

.talleres__select {
  min-height: var(--alto-control);
  padding: 0 var(--space-3);
  border: var(--borde-fino) solid var(--color-linea);
  border-radius: var(--radius-control);
  background: var(--color-superficie);
  color: var(--color-texto);
  font-size: var(--texto-sm);
  cursor: pointer;
}

.talleres__cuadricula {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, var(--ancho-menu)), 1fr));
  gap: var(--space-6) var(--space-5);
  margin: 0;
  padding: 0;
  list-style: none;
}

.tarjeta-taller {
  display: flex;
  flex-direction: column;
  border-radius: var(--radius-foto);
  text-decoration: none;
}

.tarjeta-taller:hover {
  color: inherit;
}

.tarjeta-taller__foto {
  position: relative;
  display: grid;
  place-items: center;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  border-radius: var(--radius-foto);
  background: var(--color-suave);
}

.tarjeta-taller__foto img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.tarjeta-taller__inicial {
  display: grid;
  place-items: center;
  width: calc(var(--tamano-avatar) * 3);
  height: calc(var(--tamano-avatar) * 3);
  border-radius: var(--radius-pildora);
  background: var(--color-etiqueta-fondo);
  color: var(--color-etiqueta-texto);
  font-family: var(--font-titulos);
  font-size: var(--texto-3xl);
  font-weight: 700;
}

.tarjeta-taller__info {
  padding-top: var(--space-3);
}

.tarjeta-taller__nombre {
  font-size: var(--texto-lg);
  line-height: 1.25;
}

.tarjeta-taller:hover .tarjeta-taller__nombre {
  text-decoration: underline;
}

.tarjeta-taller__artesano {
  margin-top: var(--space-1);
  font-size: var(--texto-sm);
}

.tarjeta-taller__origen {
  margin-top: var(--space-1);
  color: var(--color-texto-secundario);
  font-size: var(--texto-nota);
}

.tarjeta-taller__piezas {
  margin-top: var(--space-2);
  font-family: var(--font-titulos);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.talleres__vacio {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-7) var(--space-4);
  text-align: center;
}

.talleres__vacio-titulo {
  font-size: var(--texto-xl);
}

.talleres__vacio-texto {
  color: var(--color-texto-secundario);
  font-size: var(--texto-sm);
}

@media (max-width: 40rem) {
  .talleres {
    padding-block: var(--space-5);
  }

  .talleres__titulo {
    font-size: var(--texto-2xl);
  }

  .talleres__filtro {
    width: 100%;
  }

  .talleres__cuadricula {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-5) var(--space-3);
  }

  .tarjeta-taller__foto {
    border-radius: var(--radius-control);
  }

  .tarjeta-taller__inicial {
    width: calc(var(--tamano-avatar) * 2);
    height: calc(var(--tamano-avatar) * 2);
    font-size: var(--texto-2xl);
  }

  .tarjeta-taller__nombre {
    font-size: var(--texto-base);
  }

  .tarjeta-taller__artesano {
    font-size: var(--texto-nota);
  }

  .tarjeta-taller__origen {
    font-size: var(--texto-xs);
  }
}
</style>
