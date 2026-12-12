import { createServer } from 'node:http'
import { createReadStream, statSync } from 'node:fs'
import { resolve, extname, sep } from 'node:path'
const root = resolve('dist')
const types = {
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.css': 'text/css',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
}
createServer((req, res) => {
  const pathname = decodeURI(new URL(req.url, 'http://localhost').pathname)
  const path = resolve(root, pathname.slice('/motion-studio/'.length) || 'index.html')
  if (
    !pathname.startsWith('/motion-studio/') ||
    !path.startsWith(root + sep) ||
    !statSync(path, { throwIfNoEntry: false })?.isFile()
  ) {
    res.writeHead(404).end('Not found')
    return
  }
  res.setHeader('Content-Type', types[extname(path)] || 'application/octet-stream')
  createReadStream(path).pipe(res)
}).listen(4231, '127.0.0.1')
