import { HERO_IDS, heroImage, HEROES, type HeroId } from './heroes.ts'
import PixelSprite from './PixelSprite.tsx'

interface HeroPickerProps {
  value: HeroId
  onChange: (id: HeroId) => void
}

export default function HeroPicker({ value, onChange }: HeroPickerProps) {
  return (
    <div role="group" aria-label="Elige tu héroe" className="grid grid-cols-4 gap-2">
      {HERO_IDS.map((id) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}
          className={`cursor-pointer border-4 p-1 pt-2 text-sm font-semibold ${value === id ? 'border-gold bg-panel-light' : 'border-panel-light bg-night'}`}>
          <PixelSprite image={heroImage(id)} className="w-full" />
          {HEROES[id].name}
        </button>
      ))}
    </div>
  )
}
