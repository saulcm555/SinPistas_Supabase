/**
 * Motor mínimo de pixel art: convierte figuras en una cuadrícula de colores
 * con tres tonos de luz, tramado y contorno. Sin imágenes externas.
 */

export interface PixelImage {
  width: number
  height: number
  /** Color de cada píxel por filas; null es transparente. */
  pixels: (string | null)[]
}

/** Contorno interior, sombra, base y luz. */
export type Ramp = readonly [contour: string, shade: string, base: string, light: string]
type Point = readonly [x: number, y: number]
type LimbPoint = readonly [x: number, y: number, radius: number]

type Shape = { ramp: Ramp; /** Detalle plano, sin volumen ni contorno. */ flat?: boolean } & (
  | { kind: 'ellipse'; x: number; y: number; rx: number; ry: number }
  | { kind: 'limb'; points: readonly LimbPoint[] }
  | { kind: 'poly'; points: readonly Point[] }
)
export type { Shape }

const OUTLINE = '#14102b'
const LIGHT_THRESHOLD = 0.66
const BASE_THRESHOLD = 0.14
const DITHER = 0.07

export const ellipse = (x: number, y: number, rx: number, ry: number, ramp: Ramp): Shape => ({ kind: 'ellipse', x, y, rx, ry, ramp })
export const limb = (points: readonly LimbPoint[], ramp: Ramp): Shape => ({ kind: 'limb', points, ramp })
export const poly = (points: readonly Point[], ramp: Ramp): Shape => ({ kind: 'poly', points, ramp })
/** Convierte una figura en detalle plano de un solo color. */
export const flat = (shape: (ramp: Ramp) => Shape, color: string): Shape => ({ ...shape([color, color, color, color]), flat: true })

/** Inclinación de la superficie en un punto, o null si el punto queda fuera de la figura. */
function surfaceAt(shape: Shape, x: number, y: number): Point | null {
  if (shape.kind === 'ellipse') {
    const nx = (x - shape.x) / shape.rx
    const ny = (y - shape.y) / shape.ry
    return nx * nx + ny * ny <= 1 ? [nx, ny] : null
  }
  if (shape.kind === 'limb') return limbSurface(shape.points, x, y)
  return isInsidePolygon(shape.points, x, y) ? polygonSurface(shape.points, x, y) : null
}

function limbSurface(points: readonly LimbPoint[], x: number, y: number): Point | null {
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, ay, ar] = points[i]
    const [bx, by, br] = points[i + 1]
    const lengthSquared = (bx - ax) ** 2 + (by - ay) ** 2 || 1
    const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / lengthSquared))
    const radius = ar + (br - ar) * t
    const nx = (x - ax - (bx - ax) * t) / radius
    const ny = (y - ay - (by - ay) * t) / radius
    if (nx * nx + ny * ny <= 1) return [nx, ny]
  }
  return null
}

function isInsidePolygon(points: readonly Point[], x: number, y: number): boolean {
  let inside = false
  points.forEach(([ax, ay], i) => {
    const [bx, by] = points[(i + 1) % points.length]
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside
  })
  return inside
}

function polygonSurface(points: readonly Point[], x: number, y: number): Point {
  const slope = (value: number, values: number[]) => {
    const min = Math.min(...values)
    return (((value - min) / (Math.max(...values) - min || 1)) * 2 - 1) * 0.65
  }
  return [slope(x, points.map((point) => point[0])), slope(y, points.map((point) => point[1]))]
}

function shade([nx, ny]: Point, ramp: Ramp, x: number, y: number): string {
  const facing = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))
  const light = -0.45 * nx - 0.65 * ny + 0.55 * facing + ((x + y) % 2 ? DITHER : -DITHER)
  return light > LIGHT_THRESHOLD ? ramp[3] : light > BASE_THRESHOLD ? ramp[2] : ramp[1]
}

/** Dibuja las figuras en orden: las últimas quedan encima. */
export function renderShapes(width: number, height: number, shapes: readonly Shape[]): PixelImage {
  const pixels = new Array<string | null>(width * height).fill(null)
  const owners = new Array<number>(width * height).fill(-1)

  shapes.forEach((shape, owner) => {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const surface = surfaceAt(shape, x + 0.5, y + 0.5)
        if (!surface) continue
        pixels[y * width + x] = shape.flat ? shape.ramp[2] : shade(surface, shape.ramp, x, y)
        owners[y * width + x] = owner
      }
    }
  })
  return { width, height, pixels: addContours(width, height, pixels, owners, shapes) }
}

function addContours(
  width: number, height: number, pixels: (string | null)[], owners: number[], shapes: readonly Shape[],
): (string | null)[] {
  const ownerAt = (x: number, y: number) => (x < 0 || y < 0 || x >= width || y >= height ? undefined : owners[y * width + x])

  return pixels.map((color, i) => {
    if (color === null) return null
    const owner = owners[i]
    const x = i % width
    const y = Math.floor(i / width)
    const around = [ownerAt(x - 1, y), ownerAt(x + 1, y), ownerAt(x, y - 1), ownerAt(x, y + 1)]
    if (around.includes(-1)) return OUTLINE
    if (shapes[owner].flat) return color
    return around.some((other) => other !== undefined && other < owner && !shapes[other].flat) ? shapes[owner].ramp[0] : color
  })
}

/** Imagen escrita a mano: cada letra es un color y el punto es transparente. */
export function fromRows(rows: readonly string[], colors: Readonly<Record<string, string>>): PixelImage {
  return { width: rows[0].length, height: rows.length, pixels: rows.flatMap((row) => [...row].map((cell) => colors[cell] ?? null)) }
}
