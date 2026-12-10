import type { Room } from '../lib/types.ts'

export interface Rules {
  seconds: number
  hearts: number
  errorCost: number
  timeoutCost: number
  eliminates: boolean
  /** Cuántos jugadores cuentan como rápidos; 0 lo desactiva. */
  fastSlots: number
  /** Respuestas rápidas para ganar un comodín; null lo desactiva. */
  wildcardThreshold: number | null
  koMode: 'honor' | 'watch'
}

export const MIN_QUESTIONS = 3
export const MAX_QUESTIONS = 10
export const DEFAULT_QUESTIONS = 5
export const SECONDS_OPTIONS = [10, 15, 20, 30]
export const DEFAULT_SECONDS = 20
export const FAST_OPTIONS = [1, 3, 5, 0]

const autoHearts = (questions: number) => Math.ceil(questions * 0.6)
const autoWildcard = (questions: number) => Math.max(2, Math.ceil(questions / 2))
export const maxWildcard = (questions: number) => Math.max(2, questions - 1)

export interface Preset {
  name: string
  hint: string
  build: (questions: number) => Omit<Rules, 'seconds'>
}

const base = (questions: number): Omit<Rules, 'seconds'> => ({
  hearts: autoHearts(questions),
  errorCost: 1,
  timeoutCost: 1,
  eliminates: true,
  fastSlots: 3,
  wildcardThreshold: autoWildcard(questions),
  koMode: 'honor',
})

export const PRESETS: Preset[] = [
  { name: 'Clásico', hint: 'Corazones y comodín', build: base },
  { name: 'Supervivencia', hint: 'Tardar cuesta 2 corazones', build: (n) => ({ ...base(n), timeoutCost: 2, wildcardThreshold: null }) },
  { name: 'Relajado', hint: 'Nadie queda fuera', build: (n) => ({ ...base(n), errorCost: 0, timeoutCost: 0, eliminates: false }) },
]

export const roomRules = (room: Room): Rules => ({
  seconds: room.seconds,
  hearts: room.max_hearts,
  errorCost: room.error_cost,
  timeoutCost: room.timeout_cost,
  eliminates: room.eliminates,
  fastSlots: room.fast_slots,
  wildcardThreshold: room.wildcard_threshold,
  koMode: room.ko_mode,
})

export function matchesPreset(rules: Rules, preset: Preset, questions: number): boolean {
  return JSON.stringify({ ...preset.build(questions), seconds: rules.seconds }) === JSON.stringify({ ...preset.build(questions), ...rules })
}

const hearts = (count: number) => (count === 1 ? '1 corazón' : `${count} corazones`)

/** Resumen de las reglas para los jugadores. */
export function describeRules(rules: Rules): string[] {
  const lines = [`${rules.seconds} segundos por pregunta`]
  if (rules.eliminates) {
    lines.push(`Empiezas con ${hearts(rules.hearts)}`)
    if (rules.errorCost > 0) lines.push(`Fallar quita ${hearts(rules.errorCost)}`)
    if (rules.timeoutCost > 0) lines.push(`No responder quita ${hearts(rules.timeoutCost)}`)
  } else {
    lines.push('Nadie queda eliminado')
  }
  if (rules.fastSlots > 0) {
    lines.push(rules.fastSlots === 1 ? 'El primero en acertar hace crítico' : `Los primeros ${rules.fastSlots} en acertar hacen crítico`)
  }
  if (rules.wildcardThreshold !== null) lines.push(`${rules.wildcardThreshold} críticos te dan un comodín`)
  return lines
}
