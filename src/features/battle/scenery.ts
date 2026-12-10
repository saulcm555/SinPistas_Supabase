import type { PixelImage } from './engine.ts'

export const SCENE_WIDTH = 240
export const SCENE_HEIGHT = 120

const HORIZON = 60
const SHORE = 76
const SKY = ['#25245e', '#473a8c', '#7d4a9c', '#c95f93', '#f58f7c', '#ffc27a']
const PLATFORMS = [
  { x: 176, y: 80, rx: 52, ry: 9 },
  { x: 58, y: 117, rx: 60, ry: 13 },
]
const SUN = { x: 112, y: 56, radius: 20 }

function platformColor(x: number, y: number): string | null {
  for (const platform of PLATFORMS) {
    const reach = ((x - platform.x) / platform.rx) ** 2 + ((y - platform.y) / platform.ry) ** 2
    if (reach > 1) continue
    return reach > 0.82 ? '#a8743c' : reach > 0.6 ? '#d9ab62' : '#f0cf8c'
  }
  return null
}

function skyColor(x: number, y: number): string {
  const fromSun = Math.hypot(x - SUN.x, y - SUN.y)
  const isStripe = y > SUN.y - 14 && y % 5 === 0
  if (fromSun < SUN.radius && !isStripe) return y < SUN.y - 8 ? '#fff0b0' : '#ffdc8a'
  // El tramado suaviza el paso de una banda de color a la siguiente.
  const dither = (x + y) % 2 ? 0.2 : -0.2
  const band = Math.round((y / HORIZON) * (SKY.length - 1) + dither)
  return SKY[Math.min(SKY.length - 1, Math.max(0, band))]
}

function seaColor(x: number, y: number): string {
  const isGlint = Math.abs(x - SUN.x) < SUN.radius - (y - HORIZON) / 2 && (x + y * 3) % 5 < 2
  if (isGlint) return '#ffd9a0'
  return (x * 3 + y * 17) % 29 < 4 ? '#6fb3e0' : y < HORIZON + 6 ? '#3a7cc0' : '#2c64a6'
}

function sandColor(x: number, y: number): string {
  if (y < SHORE + 2) return '#f7ecd0'
  return (x * 7 + y * 11) % 23 < 2 ? '#c99a58' : (x + y) % 2 && y > SHORE + 22 ? '#d9b273' : '#e3bf80'
}

/** Playa al atardecer, fondo de todas las batallas. */
function paintScenery(): PixelImage {
  const pixels = Array.from({ length: SCENE_WIDTH * SCENE_HEIGHT }, (_, i) => {
    const x = i % SCENE_WIDTH
    const y = Math.floor(i / SCENE_WIDTH)
    return platformColor(x, y) ?? (y < HORIZON ? skyColor(x, y) : y < SHORE ? seaColor(x, y) : sandColor(x, y))
  })
  return { width: SCENE_WIDTH, height: SCENE_HEIGHT, pixels }
}

export const SCENERY = paintScenery()
