// Shows the page at http://localhost:4664. Nothing else on the network can reach it.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize, sep } from 'node:path'

const root = import.meta.dirname
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.pgn': 'text/plain' }
createServer(async (ask, answer) => {
  try {
    const path = normalize(decodeURIComponent(new URL(ask.url, 'http://x').pathname))
    const file = join(root, path.endsWith(sep) ? path + 'index.html' : path)
    if (!file.startsWith(root + sep)) throw new Error()
    const body = await readFile(file)
    answer.writeHead(200, { 'Content-Type': (types[extname(file)] ?? 'application/octet-stream') + '; charset=utf-8' }).end(body)
  } catch { answer.writeHead(404).end('Not here') }
}).listen(4664, '127.0.0.1', () => console.log('http://localhost:4664'))
