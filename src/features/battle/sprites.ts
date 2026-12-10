import type { Palette } from '../../lib/types.ts'

/** Cada letra es un color de SpriteColors; el punto es transparente. */
export type Sprite = readonly string[]
export type SpriteColors = Readonly<Record<string, string>>

const NIGHT = '#0b1026'
const CREAM = '#f4ead5'

export const MONSTER: Sprite = [
  '...b......b...',
  '...bb....bb...',
  '..bbbbbbbbbb..',
  '.bbbbbbbbbbbb.',
  '.bbwwbbbbwwbb.',
  'bbbwnbbbbnwbbb',
  'bbbwwbbbbwwbbb',
  'bbbbbbbbbbbbbb',
  'dbbnnnnnnnnbbd',
  'dbbnwnwnwnwbbd',
  'd.bbnnnnnnbb.d',
  '..bbbbbbbbbb..',
  '..dd.dd.dd.d..',
]

export const HERO: Sprite = [
  '....rrrr....',
  '...rrrrrr...',
  '...hhssss...',
  '...hsnsns...',
  '....ssss...g',
  '..cccccc..g.',
  '.sccccccsg..',
  '.s.cccc.ss..',
  '...yyyy.....',
  '...p..p.....',
  '...p..p.....',
  '..nn..nn....',
]

export const HEART: Sprite = ['.xx.xx.', 'xwxxxxx', 'xxxxxxx', '.xxxxx.', '..xxx..', '...x...']

export const HERO_COLORS: SpriteColors = {
  r: '#ff6b6b', h: '#6b3f1d', s: '#ffd3a1', n: NIGHT, c: '#5b9dff', y: '#ffcb3d', p: '#8fa0ff', g: CREAM,
}

export const FULL_HEART: SpriteColors = { x: '#ff6b6b', w: '#ffffff' }
export const EMPTY_HEART: SpriteColors = { x: '#3b4780', w: '#3b4780' }

export const MONSTER_COLORS: Record<Palette, SpriteColors> = {
  emerald: { b: '#34d399', d: '#0f8f63', w: CREAM, n: NIGHT },
  violet: { b: '#a78bfa', d: '#6d4ad6', w: CREAM, n: NIGHT },
  amber: { b: '#fbbf24', d: '#b77907', w: CREAM, n: NIGHT },
  crimson: { b: '#fb5c74', d: '#a91d38', w: CREAM, n: NIGHT },
}
