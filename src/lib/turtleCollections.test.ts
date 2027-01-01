import { expect, test } from 'bun:test'
import { Mesh, PerspectiveCamera, Scene } from 'three'
import type { WebGLRenderer } from 'three'
import { bundleParts } from './turtleShop'
import { collectionMarks, collections } from './turtleCollections'
import { auraStyle, trailStyle, turtleAura, turtleTrail } from './turtleEffects'

test('all seasonal and permanent collections preview the two current stock models and their own effects before purchase', () => {
  expect(collections.length).toBe(8)
  const ids = new Set<string>()
  for (const [index, pack] of collections.entries()) {
    const models = ['back', 'head'].map((slot, part) => ({
      id: pack.id + '_' + slot, name: pack.id, owner: 'turtle', slot,
      hash: (index * 2 + part + 1).toString(16).padStart(64, '0'),
    }))
    const parts = bundleParts(null, pack.id + '_bundle', [{ ...models[0], owner: 'other', hash: 'untrusted' }, ...models])
    expect(parts.map(p => p.kind)).toEqual(['model', 'model', 'aura', 'trail', 'emote'])
    expect(parts.slice(0, 2).map(p => p.hash)).toEqual(models.map(m => m.hash))
    expect(parts.map(p => p.slot)).toEqual(['back', 'head', 'aura', 'trail', 'emote'])
    expect(auraStyle(parts[2].id)).toBe(index + 7)
    expect(trailStyle(parts[3].id)).toBe(index + 3)
    expect(parts[4].id).toBe(pack.emote)
    parts.forEach(p => ids.add(p.id))
  }
  expect(ids.size).toBe(40)
  expect(new Set(collectionMarks.map(rows => rows.join(','))).size).toBe(9)
  for (const old of ['demon', 'angel', 'husky']) expect(bundleParts(null, old + '_bundle')).toHaveLength(5)
  expect(bundleParts(null, 'missing_bundle')).toHaveLength(0)
})

test('each collection produces finite, changing geometry with its own texture coordinates', async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'document')
  const paint = { fillStyle: '', fillRect() {} }
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ getContext: () => paint }) } })
  try {
    const camera = new PerspectiveCamera()
    const scene = new Scene()
    for (const [make, suffix] of [[turtleAura, '_aura'], [turtleTrail, '_trail']] as const) {
      const tiles = new Set<string>()
      for (const pack of collections) {
        const fx = make(pack.id + suffix)
        await Promise.resolve()
        try {
          const mesh = fx.object.children[0] as Mesh
          expect(mesh.visible).toBe(true)
          const draw = (t: number) => {
            fx.update(t)
            mesh.onBeforeRender({} as WebGLRenderer, scene, camera, mesh.geometry, Array.isArray(mesh.material) ? mesh.material[0] : mesh.material, null as never)
            expect(mesh.geometry.drawRange.count).toBeGreaterThan(0)
            const values = Array.from(mesh.geometry.getAttribute('position').array)
            expect(values.every(Number.isFinite)).toBe(true)
            tiles.add(Array.from(mesh.geometry.getAttribute('uv').array.slice(0, 8)).join(','))
            return values
          }
          expect(draw(0.25)).not.toEqual(draw(0.65))
        } finally {
          fx.dispose()
        }
      }
      expect(tiles.size).toBe(8)
    }
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'document', descriptor)
    else Reflect.deleteProperty(globalThis, 'document')
  }
})
