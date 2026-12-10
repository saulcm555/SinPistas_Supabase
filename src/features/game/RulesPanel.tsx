import {
  describeRules, FAST_OPTIONS, matchesPreset, maxWildcard, PRESETS, roomRules, SECONDS_OPTIONS, type Rules,
} from '../../domain/rules.ts'
import type { Room } from '../../lib/types.ts'

interface RulesPanelProps {
  room: Room
  playerCount: number
  disabled: boolean
  onChange: (rules: Rules) => void
}

const CROWD = 5
const OFF = 'off'
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)

/** Reglas de la sala, editables por el anfitrión hasta que empieza la partida. */
export default function RulesPanel({ room, playerCount, disabled, onChange }: RulesPanelProps) {
  const rules = roomRules(room)
  const questions = room.question_count
  const change = (patch: Partial<Rules>) => onChange({ ...rules, ...patch })

  return (
    <section className="panel space-y-4">
      <h2 className="heading">Reglas</h2>
      <div className="grid gap-3 sm:grid-cols-3" role="group" aria-label="Estilo de juego">
        {PRESETS.map((preset) => {
          const isActive = matchesPreset(rules, preset, questions)
          return (
            <button key={preset.name} disabled={disabled} aria-pressed={isActive} onClick={() => change(preset.build(questions))}
              className={`cursor-pointer border-4 p-3 text-left ${isActive ? 'border-gold bg-gold text-night' : 'border-panel-light bg-panel-light'}`}>
              <strong className="block">{preset.name}</strong>
              <span className="text-sm">{preset.hint}</span>
            </button>
          )
        })}
      </div>

      <details>
        <summary className="cursor-pointer font-bold">Personalizar</summary>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Choice label="Tiempo por pregunta" disabled={disabled} value={String(rules.seconds)}
            options={SECONDS_OPTIONS.map((s) => [String(s), `${s} segundos`])} onChange={(value) => change({ seconds: Number(value) })} />
          <Choice label="Corazones" disabled={disabled} value={rules.eliminates ? String(rules.hearts) : OFF}
            options={[...range(1, questions).map((n): [string, string] => [String(n), String(n)]), [OFF, 'Sin eliminación']]}
            onChange={(value) => change(value === OFF ? { eliminates: false } : { eliminates: true, hearts: Number(value) })} />
          <Choice label="Corazones que cuesta fallar" disabled={disabled} value={String(rules.errorCost)}
            options={range(0, 3).map((n) => [String(n), String(n)])} onChange={(value) => change({ errorCost: Number(value) })} />
          <Choice label="Corazones que cuesta no responder" disabled={disabled} value={String(rules.timeoutCost)}
            options={range(0, 3).map((n) => [String(n), String(n)])} onChange={(value) => change({ timeoutCost: Number(value) })} />
          <Choice label="Respuesta rápida (crítico)" disabled={disabled} value={String(rules.fastSlots)}
            options={FAST_OPTIONS.map((n) => [String(n), n === 0 ? 'Desactivada' : n === 1 ? 'Solo el primero' : `Los primeros ${n}`])}
            onChange={(value) => change({ fastSlots: Number(value) })} />
          <Choice label="Comodín" disabled={disabled || rules.fastSlots === 0} value={rules.wildcardThreshold === null ? OFF : String(rules.wildcardThreshold)}
            options={[...range(2, maxWildcard(questions)).map((n): [string, string] => [String(n), `Con ${n} respuestas rápidas`]), [OFF, 'Desactivado']]}
            onChange={(value) => change({ wildcardThreshold: value === OFF ? null : Number(value) })} />
          <Choice label="Al quedar K.O." disabled={disabled || !rules.eliminates} value={rules.koMode}
            options={[['honor', 'Jugar por honor'], ['watch', 'Solo mirar']]} onChange={(value) => change({ koMode: value === 'watch' ? 'watch' : 'honor' })} />
        </div>
      </details>

      {rules.fastSlots === 1 && rules.wildcardThreshold !== null && playerCount > CROWD && (
        <p className="text-gold">Con tantos jugadores y un solo rápido, casi nadie ganará el comodín.</p>
      )}
      <p className="text-base opacity-80">{describeRules(rules).join(' · ')}</p>
    </section>
  )
}

interface ChoiceProps {
  label: string
  value: string
  options: [value: string, text: string][]
  disabled: boolean
  onChange: (value: string) => void
}

function Choice({ label, value, options, disabled, onChange }: ChoiceProps) {
  return (
    <label className="block text-base">
      {label}
      <select className="field mt-1 disabled:opacity-50" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        {options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
      </select>
    </label>
  )
}
