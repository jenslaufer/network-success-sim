import { afterAll, beforeAll, expect, test } from 'vitest'
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { serve } from './serve.mjs'

let server, base
beforeAll(async () => {
  const root = await mkdtemp(join(tmpdir(), 'serve-'))
  await mkdir(join(root, 'de/film'), { recursive: true })
  await writeFile(join(root, 'de/film/index.html'), '<p>film</p>')
  await writeFile(join(root, 'core.wasm'), 'w')
  await writeFile(join(root, 'a.mp3'), 'm')
  await writeFile(join(root, 'd.json'), '{}')
  server = await serve(root)
  base = `http://127.0.0.1:${server.address().port}`
})
afterAll(() => server.close())

const get = (p) => fetch(base + p)

test('a directory answers with its index.html, query ignored', async () => {
  const r = await get('/de/film/?record=1')
  expect(r.status).toBe(200)
  expect(r.headers.get('content-type')).toMatch(/^text\/html/)
  expect(await r.text()).toBe('<p>film</p>')
})

test('wasm, mp3 and json get their MIME types', async () => {
  expect((await get('/core.wasm')).headers.get('content-type')).toBe('application/wasm')
  expect((await get('/a.mp3')).headers.get('content-type')).toBe('audio/mpeg')
  expect((await get('/d.json')).headers.get('content-type')).toBe('application/json')
})

test('missing files and paths outside the root answer 404', async () => {
  expect((await get('/nope.js')).status).toBe(404)
  expect((await get('/../../etc/passwd')).status).toBe(404)
  expect((await get('/%2e%2e/%2e%2e/etc/passwd')).status).toBe(404)
})
