import { useEffect, useRef, type CSSProperties } from 'react'
import type { PixelImage } from './engine.ts'

interface PixelSpriteProps {
  image: PixelImage
  className?: string
  style?: CSSProperties
}

export default function PixelSprite({ image, className = '', style }: PixelSpriteProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const context = canvasRef.current?.getContext('2d')
    if (!context) return
    context.clearRect(0, 0, image.width, image.height)
    image.pixels.forEach((color, i) => {
      if (color === null) return
      context.fillStyle = color
      context.fillRect(i % image.width, Math.floor(i / image.width), 1, 1)
    })
  }, [image])

  return (
    <canvas ref={canvasRef} width={image.width} height={image.height} aria-hidden style={style}
      className={`[image-rendering:pixelated] ${className}`} />
  )
}
