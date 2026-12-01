// Erzeugt die PWA-Icons aus public/icon.svg.
// Aufruf: npm install --no-save sharp && node scripts/make-icons.mjs
// (sharp ist absichtlich keine Projektabhängigkeit, die Icons werden eingecheckt.)
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const BG = '#0b0d10'
const svg = await readFile(new URL('../public/icon.svg', import.meta.url))

// [Dateiname, Kantenlänge, ohne Alphakanal]. iOS füllt Transparenz im Home-Icon schwarz.
const targets = [
  ['pwa-64x64.png', 64, false],
  ['pwa-192x192.png', 192, false],
  ['pwa-512x512.png', 512, false],
  ['maskable-icon-512x512.png', 512, true],
  ['apple-touch-icon-180x180.png', 180, true],
]

for (const [name, size, opaque] of targets) {
  let img = sharp(svg, { density: 384 }).resize(size, size)
  if (opaque) img = img.flatten({ background: BG })
  await img.png().toFile(fileURLToPath(new URL(`../public/${name}`, import.meta.url)))
  console.log(name)
}
