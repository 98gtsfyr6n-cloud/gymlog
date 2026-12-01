import { describe, expect, it } from 'vitest'
import {
  formatNumber,
  fromDisplayWeight,
  kgToLb,
  lbToKg,
  parseDecimal,
  toDisplayWeight,
} from '../../src/domain/units.ts'

describe('Umrechnung kg und lb', () => {
  it('rechnet 1 kg in 2,20462 lb um', () => {
    expect(kgToLb(1)).toBeCloseTo(2.20462, 5)
  })

  it('rechnet 135 lb in 61,23497 kg um', () => {
    expect(lbToKg(135)).toBeCloseTo(61.23497, 5)
  })

  it('driftet beim Hin- und Zurückrechnen nicht', () => {
    expect(lbToKg(kgToLb(82.5))).toBeCloseTo(82.5, 10)
  })

  it('lässt Gewichte in kg unverändert', () => {
    expect(toDisplayWeight(82.5, 'kg')).toBe(82.5)
    expect(fromDisplayWeight(82.5, 'kg')).toBe(82.5)
  })

  it('zeigt kg-Gewichte als lb an und rechnet lb-Eingaben zurück', () => {
    expect(toDisplayWeight(61.23497, 'lb')).toBeCloseTo(135, 4)
    expect(fromDisplayWeight(135, 'lb')).toBeCloseTo(61.23497, 5)
  })
})

describe('formatNumber', () => {
  it.each([
    [82.5, undefined, '82,5'],
    [80, undefined, '80'],
    [2.2679618, 2, '2,27'],
    [1234.5, undefined, '1234,5'], // keine Tausendertrennzeichen
    [0.1 + 0.2, undefined, '0,3'], // Gleitkomma-Rest wird abgeschnitten
  ])('formatiert %s (max. %s Nachkommastellen) als %s', (value, decimals, expected) => {
    expect(formatNumber(value, decimals)).toBe(expected)
  })
})

describe('parseDecimal', () => {
  it.each([
    ['82,5', 82.5],
    ['82.5', 82.5],
    [' 7 ', 7],
    ['5,', 5],
    [',5', 0.5],
    ['-5', -5],
  ])('liest %j als %s', (input, expected) => {
    expect(parseDecimal(input)).toBe(expected)
  })

  it.each(['', '   ', 'abc', '1,2,3', '1.234,5', '7 kg', '--5'])('lehnt %j ab', (input) => {
    expect(parseDecimal(input)).toBeNull()
  })
})
