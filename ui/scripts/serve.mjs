// Static server for web/ on node:http, no dependency: `serve(root, port)` resolves to the server (port 0 = a free one).
// A directory answers with its index.html; paths outside root and missing files answer 404, a malformed %-escape 400.
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, isAbsolute, join, normalize, relative, resolve, sep } from 'node:path'

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.mp3': 'audio/mpeg',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
}

/** The file for `url` under `root`, or null. normalize clamps `..` at `/`; the relative check guards anyway. Throws URIError on a bad escape. */
async function file(root, url) {
  let path = join(root, normalize(decodeURIComponent(new URL(url, 'http://x').pathname)))
  const rel = relative(root, path)
  if (rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)) return null
  const s = await stat(path).catch(() => null)
  if (s?.isDirectory()) path = join(path, 'index.html')
  return readFile(path).then((body) => ({ path, body }), () => null)
}

export function serve(root, port = 0) {
  const base = resolve(root)
  const server = createServer(async (req, res) => {
    const f = await file(base, req.url).catch((e) => (e instanceof URIError ? 'bad' : Promise.reject(e)))
    if (f === 'bad') return res.writeHead(400).end('bad request')
    if (!f) return res.writeHead(404).end('not found')
    res.writeHead(200, { 'content-type': TYPES[extname(f.path)] ?? 'application/octet-stream' }).end(f.body)
  })
  return new Promise((ok) => server.listen(port, '127.0.0.1', () => ok(server)))
}

// `node serve.mjs <root> [port]` serves until stopped
if (import.meta.url === `file://${process.argv[1]}`) {
  const server = await serve(process.argv[2] ?? '../web', Number(process.argv[3] ?? 8080))
  console.log(`http://127.0.0.1:${server.address().port}/`)
}
