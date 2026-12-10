import type { Palette } from '../../lib/types.ts'
import { ellipse, flat, limb, poly, renderShapes, type PixelImage, type Ramp, type Shape } from './engine.ts'

const SIZE = 64
const DARK = '#1b1230'
const IVORY: Ramp = ['#7d6a4a', '#cdb98f', '#f3e6c4', '#ffffff']

const dot = (x: number, y: number, rx: number, ry: number, color: string) => flat((ramp) => ellipse(x, y, rx, ry, ramp), color)
const line = (points: readonly (readonly [number, number, number])[], color: string) => flat((ramp) => limb(points, ramp), color)
const fang = (x: number, y: number, size: number) =>
  flat((ramp) => poly([[x - size / 2, y], [x + size / 2, y], [x, y + size]], ramp), '#fff6dd')

/** Tortuga con cristales de hoja en el caparazón. */
function leafBeast(): Shape[] {
  const skin: Ramp = ['#0d4a3a', '#1f8f63', '#3ccf86', '#9bf5b8']
  const shell: Ramp = ['#2b2413', '#5f4a24', '#8d6f36', '#c7a65a']
  const leaf: Ramp = ['#0b5a2f', '#2aa14b', '#66d94f', '#d3ff8a']
  return [
    limb([[52, 46, 6], [60, 40, 4], [62, 31, 2]], skin),
    ellipse(50, 54, 8, 8, skin),
    poly([[29, 22], [23, 3], [38, 17]], leaf),
    poly([[36, 18], [42, 0], [48, 17]], leaf),
    poly([[47, 20], [60, 7], [57, 27]], leaf),
    ellipse(38, 46, 21, 9, skin),
    ellipse(39, 34, 22, 18, shell),
    ellipse(30, 28, 7, 6, shell),
    ellipse(44, 25, 8, 6, shell),
    ellipse(39, 38, 8, 6, shell),
    ellipse(54, 36, 5, 6, shell),
    ellipse(40, 56, 8, 7, skin),
    ellipse(24, 55, 8, 8, skin),
    ...[19, 24, 29, 36, 41, 46].map((x) => dot(x, 61, 1.6, 1.8, '#fff6dd')),
    ellipse(17, 36, 14, 12, skin),
    ellipse(13, 43, 11, 6, skin),
    dot(14, 33, 4.5, 4.2, '#fff6dd'),
    dot(12.5, 34, 2, 3, '#d6304a'),
    line([[8, 27, 1.4], [20, 31, 1.4]], DARK),
    line([[3, 42, 0.9], [12, 44, 0.9], [22, 41, 0.9]], DARK),
    fang(7, 43, 4),
    fang(16, 43, 4),
    dot(4.5, 37, 1, 1, DARK),
  ]
}

/** Pulpo abisal con tentáculos en alto. */
function abyssOctopus(): Shape[] {
  const skin: Ramp = ['#2d1a63', '#5b3bb5', '#8d6bea', '#cdb4ff']
  return [
    limb([[46, 38, 5], [58, 34, 4], [61, 22, 3], [55, 14, 1.8]], skin),
    limb([[18, 38, 5], [6, 34, 4], [3, 22, 3], [9, 14, 1.8]], skin),
    limb([[20, 44, 6], [10, 50, 5], [5, 60, 2.5]], skin),
    limb([[44, 44, 6], [54, 50, 5], [59, 60, 2.5]], skin),
    limb([[27, 47, 6], [20, 57, 4.5], [13, 61, 2.5]], skin),
    limb([[38, 47, 6], [45, 57, 4.5], [52, 61, 2.5]], skin),
    limb([[32, 48, 6], [32, 59, 3.5]], skin),
    ellipse(32, 27, 21, 23, skin),
    dot(22, 12, 4, 2.5, '#cdb4ff'),
    dot(43, 14, 3, 2.5, '#5b3bb5'),
    dot(34, 9, 2.5, 1.8, '#5b3bb5'),
    dot(50, 25, 1.6, 2.4, '#5b3bb5'),
    dot(22, 29, 6.5, 6, '#ffe45c'),
    dot(42, 29, 6.5, 6, '#ffe45c'),
    dot(21, 30, 2, 4.8, DARK),
    dot(41, 30, 2, 4.8, DARK),
    dot(20, 27.5, 1, 1, '#ffffff'),
    dot(40, 27.5, 1, 1, '#ffffff'),
    line([[13, 20, 2], [29, 26, 2]], '#2d1a63'),
    line([[51, 20, 2], [36, 26, 2]], '#2d1a63'),
    dot(32, 41, 10, 4.8, DARK),
    dot(32, 43.5, 5, 2, '#d84a7a'),
    ...[25, 29.5, 34.5, 39].map((x) => fang(x, 37.5, 4)),
  ]
}

/** Pez globo acorazado de púas. */
function spikyPuffer(): Shape[] {
  const skin: Ramp = ['#6b3706', '#c47a12', '#f7b52c', '#ffe88a']
  const spike: Ramp = ['#5a1f0a', '#a8401a', '#e8702a', '#ffb877']
  const SPIKES = 16
  const spikes = Array.from({ length: SPIKES }, (_, i) => {
    const angle = (i / SPIKES) * Math.PI * 2
    const at = (turn: number, reach: number) => [31 + Math.cos(angle + turn) * 21 * reach, 34 + Math.sin(angle + turn) * 19 * reach] as const
    return poly([at(-0.22, 0.9), at(0, 1.45), at(0.22, 0.9)], spike)
  })
  return [
    poly([[50, 33], [63, 19], [60, 34], [63, 49], [50, 38]], spike),
    ...spikes,
    ellipse(31, 34, 22, 20, skin),
    ellipse(27, 45, 16, 9, IVORY),
    ellipse(48, 39, 5, 8, spike),
    dot(28, 18, 4, 1.8, '#c47a12'),
    dot(41, 20, 3, 1.8, '#c47a12'),
    dot(47, 28, 1.8, 2.4, '#c47a12'),
    dot(18, 27, 6, 6, '#fff6dd'),
    dot(36, 27, 6.5, 6.5, '#fff6dd'),
    dot(17, 28.5, 2.4, 3.4, '#c21d2f'),
    dot(34.5, 28.5, 2.6, 3.6, '#c21d2f'),
    dot(17, 28.5, 1, 2, DARK),
    dot(34.5, 28.5, 1.1, 2.2, DARK),
    line([[10, 18.5, 1.8], [24, 24, 1.8]], '#6b3706'),
    line([[44, 18.5, 1.8], [30, 24, 1.8]], '#6b3706'),
    dot(26, 42, 12, 6.5, DARK),
    dot(27, 45, 6, 2.6, '#d84a4a'),
    ...[17.5, 22.5, 27.5, 32.5].map((x) => fang(x, 37, 5)),
  ]
}

/** Dragón alado que escupe fuego. */
function fireDragon(): Shape[] {
  const skin: Ramp = ['#5a0f22', '#a81f36', '#e8424f', '#ff9a86']
  const wing: Ramp = ['#3d0b2a', '#7a1a4a', '#b5326a', '#f07aa0']
  const belly: Ramp = ['#8a4a12', '#e0993a', '#ffcf6b', '#fff0b8']
  const fire: Ramp = ['#c23a0a', '#ff7a1a', '#ffc13a', '#fff3a8']
  return [
    poly([[40, 34], [16, 6], [27, 10], [31, 1], [38, 11], [46, 4], [48, 32]], wing),
    limb([[46, 52, 7], [57, 52, 5], [62, 42, 3], [58, 33, 1.8]], skin),
    poly([[56, 35], [53, 26], [58, 29], [60, 22], [63, 31], [60, 36]], fire),
    poly([[42, 36], [47, 7], [53, 15], [61, 5], [60, 18], [64, 25], [57, 28], [54, 40]], wing),
    ellipse(39, 45, 15, 16, skin),
    ellipse(33, 47, 9, 13, belly),
    ellipse(48, 58, 8, 6, skin),
    ellipse(28, 59, 8, 5, skin),
    ...[22, 27, 32, 43, 48, 53].map((x) => dot(x, 62, 1.6, 1.4, '#fff6dd')),
    limb([[36, 35, 8], [28, 26, 8]], skin),
    limb([[30, 41, 4], [20, 45, 3.5], [15, 43, 2.8]], skin),
    ...[12, 14.5, 17].map((x) => dot(x, 46, 1, 1.6, '#fff6dd')),
    limb([[29, 13, 3], [36, 6, 2], [43, 5, 1]], IVORY),
    limb([[21, 11, 2.6], [24, 4, 1.8], [29, 1, 1]], IVORY),
    ellipse(24, 20, 12, 10, skin),
    ellipse(13, 24, 9, 6.5, skin),
    poly([[7, 29], [-2, 25], [2, 31], [-3, 36], [6, 35], [11, 31]], fire),
    dot(21, 18, 3.4, 3, '#ffe45c'),
    dot(20, 18, 1, 2.8, DARK),
    line([[15, 14, 1.3], [26, 16.5, 1.3]], '#5a0f22'),
    dot(7.5, 21.5, 1.1, 1, DARK),
    line([[6, 28, 0.9], [15, 29, 0.9], [23, 26, 0.9]], DARK),
    fang(10, 28, 3.5),
    fang(17, 28, 3.5),
  ]
}

/** Cada paleta que elige la IA corresponde a una especie distinta. */
const BLUEPRINTS: Record<Palette, () => Shape[]> = {
  emerald: leafBeast,
  violet: abyssOctopus,
  amber: spikyPuffer,
  crimson: fireDragon,
}

const cache = new Map<Palette, PixelImage>()

export function monsterImage(palette: Palette): PixelImage {
  // La paleta llega de la base de datos: ante un valor desconocido se usa una especie válida.
  const known: Palette = palette in BLUEPRINTS ? palette : 'violet'
  const image = cache.get(known) ?? renderShapes(SIZE, SIZE, BLUEPRINTS[known]())
  cache.set(known, image)
  return image
}
