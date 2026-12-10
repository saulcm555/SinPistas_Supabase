import PixelSprite from '../battle/PixelSprite.tsx'
import { EMPTY_HEART, FULL_HEART, HEART } from '../battle/sprites.ts'

export default function Hearts({ hearts, max }: { hearts: number; max: number }) {
  return (
    <span role="img" aria-label={`${hearts} de ${max} corazones`} className="flex gap-1.5">
      {Array.from({ length: max }, (_, i) => (
        <PixelSprite key={i} sprite={HEART} colors={i < hearts ? FULL_HEART : EMPTY_HEART} className="h-6" />
      ))}
    </span>
  )
}
