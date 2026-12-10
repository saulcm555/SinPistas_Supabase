import { fromRows } from './engine.ts'
import PixelSprite from './PixelSprite.tsx'

const ROWS = ['.oo.oo.', 'oxwoxxo', 'oxxxxxo', 'oxxxxxo', '.oxxxo.', '..oxo..', '...o...']
const FULL = fromRows(ROWS, { o: '#14102b', x: '#e8424f', w: '#ffffff' })
const EMPTY = fromRows(ROWS, { o: '#14102b', x: '#b9ad93', w: '#b9ad93' })

export default function HeartRow({ hearts, max }: { hearts: number; max: number }) {
  return (
    <span role="img" aria-label={`${hearts} de ${max} corazones`} className="flex flex-wrap gap-[0.4em]">
      {Array.from({ length: max }, (_, i) => (
        <PixelSprite key={i} image={i < hearts ? FULL : EMPTY} className="h-[1.5em]" />
      ))}
    </span>
  )
}
