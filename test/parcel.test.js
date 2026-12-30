import test from 'node:test'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { bytesToMoves, movesToBytes } from '../src/game.js'
import { fromPgn, toPgn } from '../src/pgn.js'
import { KINDS, SIZE, Shelf, cut, fromGame, toGame } from '../src/parcel.js'
import { drawPicture, packPicture } from '../src/picture.js'
import { lock, openFile, packFile, unlock } from '../src/file.js'

const noise = (n, seed = 1) => Uint8Array.from({ length: n }, () => (seed = seed * 48271 % 2147483647) & 255)
const collect = games => { const s = new Shelf(); for (const g of games) s.add(fromGame(g)); return s }

test('bytes come back out of the moves', () => {
  for (const b of [noise(75), new Uint8Array(75), new Uint8Array(75).fill(255), Uint8Array.of(0)]) {
    assert.deepEqual(movesToBytes(bytesToMoves(b)), b)
  }
  for (let i = 1; i < 40; i++) assert.deepEqual(movesToBytes(bytesToMoves(noise(i, i))), noise(i, i))
})

test('PGN from other programs: clocks, comments, side lines, long moves', () => {
  const sans = bytesToMoves(noise(75))
  assert.deepEqual(fromPgn(toPgn(sans, 1)), [sans])
  const busy = '[Event "x"]\n[Annotator "1. e4 (e5)"]\n\n' + sans.map((s, i) =>
    `${Math.floor(i / 2) + 1}${i % 2 ? '...' : '.'} ${s} {[%clk 0:09:58] (hm) 1. e4} $1 ${i === 3 ? '(3. a3 (3. a4) a5)' : ''}`).join(' ') + ' 1/2-1/2'
  assert.deepEqual(fromPgn(busy), [sans])
  assert.deepEqual(movesToBytes(['e4']), movesToBytes(['e2e4']))
})

test('games without headers, one after another', () => {
  assert.deepEqual(fromPgn('1. e4 e5 2. Nf3 *\n1. d4 d5 1-0'), [['e4', 'e5', 'Nf3'], ['d4', 'd5']])
})

test('an ordinary game holds nothing', () => {
  assert.equal(fromGame('e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O'.split(' ')), null)
  assert.equal(fromGame(['e4', 'e4']), null)
})

test('one changed move is noticed', () => {
  const g = toGame(cut(KINDS.file, noise(64))[0])
  assert.ok(fromGame(g))
  assert.equal(fromGame(g.slice(0, -1)), null)
})

test('any order, one lost game per group', () => {
  const data = noise(SIZE * 20), games = cut(KINDS.file, data).map(toGame)
  assert.equal(games.length, 23)
  const shelf = collect(games.filter((_, i) => ![4, 5, 6].includes(i)).reverse())
  assert.deepEqual(shelf.lost(), [4, 5, 6])
  assert.equal(shelf.mend().length, 3)
  assert.deepEqual(shelf.bytes(), data)
})

test('two lost games of one group stay lost', () => {
  const shelf = collect(cut(KINDS.file, noise(SIZE * 20)).map(toGame).filter((_, i) => i !== 0 && i !== 3))
  shelf.mend()
  assert.deepEqual(shelf.lost(), [0, 3])
})

test('a picture with few colours comes back exactly, with a hole where a game is missing', () => {
  const rgba = new Uint8ClampedArray(32 * 32 * 4)
  for (let i = 0; i < 1024; i++) rgba.set([[255, 0, 0], [0, 128, 0], [0, 0, 255]][(i >> 3) % 3].concat(255), i * 4)
  const shelf = collect(cut(KINDS.picture, packPicture(rgba, 32)).map(toGame))
  assert.deepEqual(drawPicture(shelf.pieces, shelf.count).rgba, rgba)
  shelf.pieces.delete(1)
  assert.equal(drawPicture(shelf.pieces, shelf.count).rgba[3], 0)
})

test('files, with and without a password', async () => {
  const text = new TextEncoder().encode('satranç '.repeat(50))
  const packed = await packFile('gizli.txt', text)
  assert.ok(packed.length < text.length)
  assert.deepEqual(await openFile(packed), { name: 'gizli.txt', bytes: text })
  const shut = await lock(KINDS.file, packed, 'at')
  const shelf = collect(cut(shut.kind, shut.bytes).map(toGame))
  const open = await unlock(shelf.bytes(), 'at')
  assert.equal(open.kind, KINDS.file)
  assert.deepEqual((await openFile(open.bytes)).bytes, text)
  await assert.rejects(unlock(shelf.bytes(), 'fil'))
})

const open = path => fromPgn(readFileSync(new URL(path, import.meta.url), 'utf8'))

test('a game that went into chess.com and was copied out again', () => {
  const [back] = open('from-chess-com.pgn')
  assert.deepEqual(back, open('old-games.pgn')[1])
  assert.equal(fromGame(back).index, 1)
})

test('the example still opens: old games must not stop working', () => {
  const shelf = collect(open('old-games.pgn'))
  assert.deepEqual(shelf.lost(), [])
  assert.equal(drawPicture(shelf.pieces, shelf.count).size, 64)
})

test('the photo from the film is in the examples', () => {
  const shelf = collect(open('../examples/photo.pgn'))
  assert.deepEqual(shelf.lost(), [])
  assert.equal(drawPicture(shelf.pieces, shelf.count).size, 64)
})
