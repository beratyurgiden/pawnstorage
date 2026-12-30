#!/usr/bin/env node
// Files in and out from the command line. Pictures as pictures are in the web page.
import { readFile, writeFile } from 'node:fs/promises'
import { basename } from 'node:path'
import { existsSync } from 'node:fs'
import { KINDS, Shelf, cut, fromGame, toGame } from './src/parcel.js'
import { fromPgn, toPgn } from './src/pgn.js'
import { lock, openFile, packFile, unlock } from './src/file.js'

const [what, from, to] = process.argv.slice(2)
const password = process.env.PAWNSTORAGE_PASSWORD
const stop = text => { console.error(text); process.exit(1) }
if (!['hide', 'back'].includes(what) || !from) {
  stop('node cli.js hide secret.txt games.pgn\nnode cli.js back games.pgn [new-name]\n\nSet PAWNSTORAGE_PASSWORD to lock or unlock.')
}

if (what === 'hide') {
  const file = await readFile(from)
  let kind = KINDS.file, bytes = await packFile(basename(from), new Uint8Array(file))
  if (password) ({ kind, bytes } = await lock(kind, bytes, password))
  const games = cut(kind, bytes).map(toGame)
  await writeFile(to ?? 'games.pgn', games.map((g, i) => toPgn(g, i + 1)).join('\n'))
  console.log(`${file.length} bytes are now ${games.length} games in ${to ?? 'games.pgn'}`)
} else {
  const shelf = new Shelf()
  for (const g of fromPgn(await readFile(from, 'utf8'))) {
    const piece = fromGame(g)
    if (piece) shelf.add(piece)
  }
  if (!shelf.pieces.size) stop('These are just chess games.')
  const mended = shelf.mend()
  if (mended.length) console.log(`${mended.length} lost game(s) worked out from the spares`)
  if (shelf.lost().length) stop(`${shelf.lost().length} of ${shelf.count} games are missing`)
  let { kind } = shelf, bytes = shelf.bytes()
  if (kind === KINDS.locked) {
    if (!password) stop('This is locked. Set PAWNSTORAGE_PASSWORD.')
    try { ({ kind, bytes } = await unlock(bytes, password)) } catch { stop('Wrong password') }
  }
  if (kind === KINDS.picture) stop('This is a picture. Open it in the web page.')
  const file = await openFile(bytes)
  // The name comes out of the games, so it may not point anywhere else, and nothing gets replaced.
  const name = to ?? (basename(file.name.replaceAll('\\', '/')) || 'file')
  if (!to && (existsSync(name) || name.startsWith('.'))) stop(`Will not write "${name}" by itself. Give a name.`)
  await writeFile(name, file.bytes)
  console.log(`${file.bytes.length} bytes back in ${name}`)
}
