import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'

const root = new URL('../../', import.meta.url)
const directory = 'public/lamplight/ruins/'
const manifest = new URL(directory + 'manifest.json', root)
const read = (file) => readFileSync(new URL(file, root))
const hash = (file) => ({ file, sha256: createHash('sha256').update(read(file)).digest('hex') })

const frames = Object.values(JSON.parse(read(directory + 'frames.json')))
const images = ['archive.png', 'archive-normal.png'].map((name) => {
  const file = directory + name
  const png = read(file)
  const width = png.readUInt32BE(16)
  const height = png.readUInt32BE(20)
  assert.equal(png.toString('ascii', 1, 4), 'PNG')
  assert.deepEqual([width, height], [2048, 1600])
  for (const { left, top, w, h, ox, oy } of frames) {
    assert([left, top, w, h, ox, oy].every(Number.isInteger))
    assert(w > 0 && h > 0 && left >= 0 && top >= 0 && left + w <= width && top + h <= height)
  }
  return { ...hash(file), width, height }
})
const record = {
  copyright: 'Copyright (c) 2025-2026 Seth Wilson',
  license: 'MIT (see LICENSE in the repository root)',
  origin: 'Original procedural models adapted from the Starship Alexandria Scriptorium bake-off',
  renderer: 'Blender 5.3.0 Cycles, 32 samples for materials and 8 samples for raw world normals',
  recipe: 'blender -b -t 5 --factory-startup --python-exit-code 1 -P scripts/lamplight-ruins/bake.py',
  sources: [hash('scripts/lamplight-ruins/bake.py')],
  assets: [...images, { ...hash(directory + 'frames.json'), frames: frames.length }],
}
if (process.argv.includes('--write')) writeFileSync(manifest, JSON.stringify(record, null, 2) + '\n')
else assert.deepEqual(record, JSON.parse(readFileSync(manifest)))
console.log('Verified', frames.length, 'ruins frames and source hashes.')
