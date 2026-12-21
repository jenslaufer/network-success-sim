import { afterAll, beforeAll, expect, test } from 'vitest'
import { request } from 'node:http'
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { serve } from './serve.mjs'

let server, base
beforeAll(async () => {
  // root sits in a temp dir next to a secret file and a sibling dir whose name starts like the root's
  const parent = await mkdtemp(join(tmpdir(), 'serve-'))
  const root = join(parent, 'web')
  await mkdir(join(parent, 'web2'), { recursive: true })
  await writeFile(join(parent, 'secret.txt'), 'secret')
  await writeFile(join(parent, 'web2/secret.txt'), 'secret')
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

// the path goes out as written: fetch would normalise the dots before sending
const raw = (path) =>
  new Promise((ok, fail) => request({ host: '127.0.0.1', port: server.address().port, path }, (r) => (r.resume(), ok(r.statusCode))).on('error', fail).end())

test('missing files answer 404', async () => {
  expect((await get('/nope.js')).status).toBe(404)
})

test('no path reaches the secret next to the root or the sibling dir', async () => {
  for (const p of ['/../secret.txt', '/%2e%2e/secret.txt', '/..%2fsecret.txt', '/%2e%2e%2fsecret.txt', '/..%5csecret.txt', '/../web2/secret.txt', '/..%2fweb2%2fsecret.txt'])
    expect([p, await raw(p)]).toEqual([p, 404])
})

test('a malformed escape answers 400', async () => {
  expect(await raw('/%E0%A4%A')).toBe(400)
})
