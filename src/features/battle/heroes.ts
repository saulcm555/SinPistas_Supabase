import { readLocal, writeLocal } from '../../lib/storage.ts'
import { ellipse, flat, limb, poly, renderShapes, type PixelImage, type Ramp, type Shape } from './engine.ts'

const WIDTH = 72
const HEIGHT = 64
const STORAGE_KEY = 'sin-pistas:hero'

const SKIN: Ramp = ['#7a3f22', '#c77f4e', '#f0b27a', '#ffd9a8']
const HAIR: Ramp = ['#2a160c', '#4d2b15', '#6f4321', '#94602f']
const STEEL: Ramp = ['#2c3a5c', '#7f93b8', '#c9d8ef', '#ffffff']
const BAG: Ramp = ['#3b2413', '#7a4a22', '#a86d35', '#d19a58']
const GOLD: Ramp = ['#7a4a0c', '#c98a1c', '#ffcb3d', '#fff1a8']

export const HEROES = {
  coral: { name: 'Coral', outfit: ['#5c1420', '#a82a34', '#e0484a', '#ff9a86'] },
  marina: { name: 'Marina', outfit: ['#14265c', '#2a4fa8', '#4a86e8', '#9cc8ff'] },
  selva: { name: 'Selva', outfit: ['#0f4030', '#1f7a4f', '#3cb878', '#9bf0b4'] },
  noche: { name: 'Noche', outfit: ['#2b1550', '#5a2fa0', '#8a5ae0', '#cdb0ff'] },
} as const satisfies Record<string, { name: string; outfit: Ramp }>

export type HeroId = keyof typeof HEROES
export const HERO_IDS = Object.keys(HEROES) as HeroId[]
const DEFAULT_HERO: HeroId = 'coral'

/** Entrenador visto de espaldas, con la espada en alto. */
function heroShapes(outfit: Ramp): Shape[] {
  return [
    limb([[24, 38, 3], [13, 34, 2.4], [5, 38, 1.4]], GOLD),
    limb([[21, 45, 6.5], [13, 56, 6], [12, 64, 5]], outfit),
    poly([[20, 38], [47, 37], [53, 66], [15, 66]], outfit),
    ellipse(33, 53, 13, 14, BAG),
    poly([[21, 43], [45, 43], [43, 52], [23, 52]], BAG),
    ellipse(33, 59, 7, 5, BAG),
    flat((ramp) => ellipse(33, 51, 2, 1.6, ramp), GOLD[2]),
    limb([[46, 43, 6.5], [56, 38, 5.5], [60, 30, 5]], outfit),
    limb([[62, 23, 2.4], [70, 2, 1.3]], STEEL),
    limb([[56, 21, 1.8], [67, 25, 1.8]], GOLD),
    ellipse(61, 27, 4.5, 4.5, SKIN),
    ellipse(34, 35, 6, 5, SKIN),
    limb([[25, 38, 3.2], [43, 38, 3.2]], GOLD),
    ellipse(34, 23, 14, 13, HAIR),
    ellipse(46, 25, 3.5, 4, SKIN),
    limb([[42, 18, 3], [54, 21, 2.4]], outfit),
    ellipse(33, 17, 15.5, 11, outfit),
    limb([[19, 22, 2], [33, 26, 2], [46, 22, 2]], outfit),
    flat((ramp) => ellipse(33, 25.5, 3, 1.2, ramp), HAIR[2]),
    flat((ramp) => ellipse(33, 7, 1.8, 1.2, ramp), outfit[3]),
  ]
}

const cache = new Map<HeroId, PixelImage>()

export function heroImage(id: HeroId): PixelImage {
  const image = cache.get(id) ?? renderShapes(WIDTH, HEIGHT, heroShapes(HEROES[id].outfit))
  cache.set(id, image)
  return image
}

// El héroe es solo visual y personal: se guarda en el dispositivo, no en la sala.
export function loadHero(): HeroId {
  const saved = readLocal(STORAGE_KEY)
  return saved !== null && saved in HEROES ? (saved as HeroId) : DEFAULT_HERO
}

export const saveHero = (id: HeroId) => writeLocal(STORAGE_KEY, id)
