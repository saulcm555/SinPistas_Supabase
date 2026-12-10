import { useEffect, useRef } from 'react'
import type { Sprite, SpriteColors } from './sprites.ts'

interface PixelSpriteProps {
  sprite: Sprite
  colors: SpriteColors
  className?: string
}

export default function PixelSprite({ sprite, colors, className = '' }: PixelSpriteProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const context = canvasRef.current?.getContext('2d')
    if (!context) return
    context.clearRect(0, 0, sprite[0].length, sprite.length)
    sprite.forEach((row, y) =>
      [...row].forEach((cell, x) => {
        if (!colors[cell]) return
        context.fillStyle = colors[cell]
        context.fillRect(x, y, 1, 1)
      }),
    )
  }, [sprite, colors])

  return (
    <canvas ref={canvasRef} width={sprite[0].length} height={sprite.length} aria-hidden
      className={`[image-rendering:pixelated] ${className}`} />
  )
}
