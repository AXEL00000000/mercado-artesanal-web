import { nextTick } from 'vue'
import type { LocationQuery } from 'vue-router'

// Las mismas reglas que valida la API (auth.service.js)
export const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const TELEFONO_VALIDO = /^[0-9]{10,15}$/
export const PASSWORD_MINIMO = 8

/** Conserva ?regreso= al cambiar entre /login y /registro. */
export function consultaDeRegreso(query: LocationQuery): LocationQuery {
  return typeof query.regreso === 'string' ? { regreso: query.regreso } : {}
}

/** Lleva el foco al primer campo con error (para quien usa teclado o lector de pantalla). */
export async function enfocarPrimerError(formulario: HTMLFormElement | null): Promise<void> {
  await nextTick()
  formulario?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
}
