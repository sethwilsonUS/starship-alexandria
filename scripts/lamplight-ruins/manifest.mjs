import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'

const root = new URL('../../', import.meta.url)
const directory = 'public/lamplight/ruins/'
const manifest = new URL(directory + 'manifest.json', root)
const read = (file) => readFileSync(new URL(file, root))
const hash = (file) => ({ file, sha256: createHash('sha256').update(read(file)).digest('hex') })
const keys = new Set()

function atlas(name, metadata, expectedHeight) {
  const file = directory + metadata + '.json'
  const frames = JSON.parse(read(file))
  for (const [key, { left, top, w, h, ox, oy }] of Object.entries(frames)) {
    assert(!keys.has(key), 'Duplicate frame ' + key)
    keys.add(key)
    assert([left, top, w, h, ox, oy].every(Number.isInteger))
    assert(w > 0 && h > 0 && left >= 0 && top >= 0 && left + w <= 2048 && top + h <= expectedHeight)
  }
  const images = [name + '.png', name + '-normal.png'].map((image) => {
    const path = directory + image
    const png = read(path)
    const width = png.readUInt32BE(16)
    const height = png.readUInt32BE(20)
    assert.equal(png.toString('ascii', 1, 4), 'PNG')
    assert.deepEqual([width, height], [2048, expectedHeight])
    return { ...hash(path), width, height }
  })
  return [...images, { ...hash(file), frames: Object.keys(frames).length }]
}

const sources = ['scripts/lamplight-ruins/bake.py', 'scripts/lamplight-ruins/journeys.py']
const record = {
  copyright: 'Copyright (c) 2025-2026 Seth Wilson',
  license: 'MIT (see LICENSE in the repository root)',
  origin: 'Original procedural models adapted from the Starship Alexandria Scriptorium bake-off',
  renderer: 'Blender 5.3.0 Cycles, 32 samples for materials and 8 samples for raw world normals',
  recipe: sources.map((file) => 'blender -b -t 5 --factory-startup --python-exit-code 1 -P ' + file),
  sources: sources.map(hash),
  assets: [...atlas('archive', 'frames', 1600), ...atlas('journeys', 'journeys', 1408)],
}
if (process.argv.includes('--write')) writeFileSync(manifest, JSON.stringify(record, null, 2) + '\n')
else assert.deepEqual(record, JSON.parse(readFileSync(manifest)))
console.log('Verified', keys.size, 'ruins frames and source hashes.')
