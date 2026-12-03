const pesos = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
})

export function formatearPrecio(valor: number): string {
  return pesos.format(valor)
}

const fechaCorta = new Intl.DateTimeFormat('es-MX', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

/** Fecha ISO como "3 dic 2026". */
export function formatearFecha(iso: string): string {
  return fechaCorta.format(new Date(iso))
}
