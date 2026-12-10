// Genera la imagen para compartir (public/og.png) y los iconos con el pixel art del juego.
// Uso: npm run images
import { writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'
import { heroImage } from '../src/features/battle/heroes.ts'
import { monsterImage } from '../src/features/battle/monsters.ts'
import { SCENERY } from '../src/features/battle/scenery.ts'

const GOLD = '#ffcb3d'
const CREAM = '#f4ead5'
const NIGHT = '#0b1026'

// Letras de 5×7: cada número es una fila de 5 bits.
const GLYPHS = {
  A: [14, 17, 17, 31, 17, 17, 17], I: [31, 4, 4, 4, 4, 4, 31], N: [17, 25, 25, 21, 19, 19, 17], P: [30, 17, 17, 30, 16, 16, 16],
  S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4], ' ': [0, 0, 0, 0, 0, 0, 0],
}

const createCanvas = (width, height) => ({ width, height, pixels: new Array(width * height).fill(null) })

function fillRect(canvas, x, y, width, height, color) {
  for (let py = Math.max(0, y); py < Math.min(canvas.height, y + height); py++) {
    for (let px = Math.max(0, x); px < Math.min(canvas.width, x + width); px++) canvas.pixels[py * canvas.width + px] = color
  }
}

function drawImage(canvas, image, x, y) {
  image.pixels.forEach((color, i) => {
    if (color) fillRect(canvas, x + (i % image.width), y + Math.floor(i / image.width), 1, 1, color)
  })
}

const textWidth = (text, size) => (text.length * 6 - 1) * size

function drawText(canvas, text, x, y, size, color) {
  ;[...text].forEach((letter, i) => {
    GLYPHS[letter].forEach((bits, row) => {
      for (let column = 0; column < 5; column++) {
        if (bits & (16 >> column)) fillRect(canvas, x + (i * 6 + column) * size, y + row * size, size, size, color)
      }
    })
  })
}

function drawOutlinedText(canvas, text, x, y, size, color) {
  for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 3; dy++) drawText(canvas, text, x + dx, y + dy, size, NIGHT)
  drawText(canvas, text, x, y, size, color)
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data])
  const length = Buffer.alloc(4)
  const checksum = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  checksum.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, checksum])
}

/** Codifica el lienzo como PNG RGBA ampliado por un factor entero. */
function toPng(canvas, scale) {
  const width = canvas.width * scale
  const height = canvas.height * scale
  const rows = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const color = canvas.pixels[Math.floor(y / scale) * canvas.width + Math.floor(x / scale)]
      if (color) rows.writeUInt32BE(parseInt(color.slice(1) + 'ff', 16), y * (width * 4 + 1) + 1 + x * 4)
    }
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header.set([8, 6, 0, 0, 0], 8)
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  return Buffer.concat([signature, chunk('IHDR', header), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
}

function makeSocialImage() {
  const canvas = createCanvas(240, 126) // ×5 = 1200×630
  fillRect(canvas, 0, 0, 240, 126, SCENERY.pixels[0])
  drawImage(canvas, SCENERY, 0, 6)
  drawImage(canvas, monsterImage('crimson'), 152, 26)
  drawImage(canvas, heroImage('coral'), 22, 62)
  drawOutlinedText(canvas, 'SIN PISTAS', Math.floor((240 - textWidth('SIN PISTAS', 3)) / 2), 7, 3, GOLD)
  fillRect(canvas, 0, 0, 240, 2, CREAM)
  fillRect(canvas, 0, 124, 240, 2, CREAM)
  fillRect(canvas, 0, 0, 2, 126, CREAM)
  fillRect(canvas, 238, 0, 2, 126, CREAM)
  return toPng(canvas, 5)
}

function makeIcon(scale) {
  const canvas = createCanvas(68, 68)
  fillRect(canvas, 0, 0, 68, 68, NIGHT)
  drawImage(canvas, monsterImage('violet'), 2, 2)
  return toPng(canvas, scale)
}

writeFileSync(new URL('../public/og.png', import.meta.url), makeSocialImage())
writeFileSync(new URL('../public/icon.png', import.meta.url), makeIcon(3))
