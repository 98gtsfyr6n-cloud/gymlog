export type Unit = 'kg' | 'lb'

/** 1 lb in kg (exakt per Definition). */
export const KG_PER_LB = 0.45359237

export function kgToLb(kg: number): number {
  return kg / KG_PER_LB
}

export function lbToKg(lb: number): number {
  return lb * KG_PER_LB
}

/** Gewicht (intern kg) in der gewählten Einheit, ungerundet. */
export function toDisplayWeight(kg: number, unit: Unit): number {
  return unit === 'lb' ? kgToLb(kg) : kg
}

/** Eingabe in der gewählten Einheit zurück in kg. */
export function fromDisplayWeight(value: number, unit: Unit): number {
  return unit === 'lb' ? lbToKg(value) : value
}

/** Deutsch formatiert („82,5“), ohne Tausendertrennzeichen und ohne Nachkomma-Nullen. */
export function formatNumber(value: number, maxDecimals = 2): string {
  return new Intl.NumberFormat('de-DE', {
    maximumFractionDigits: maxDecimals,
    useGrouping: false,
  }).format(value)
}

const DECIMAL_INPUT = /^-?(\d+([.,]\d*)?|[.,]\d+)$/

/** Liest eine Zahl mit Komma oder Punkt als Dezimalzeichen, alles andere ergibt null. */
export function parseDecimal(input: string): number | null {
  const text = input.trim()
  if (!DECIMAL_INPUT.test(text)) return null
  return Number(text.replace(',', '.'))
}
