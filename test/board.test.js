import test from 'node:test'
import assert from 'node:assert/strict'
import { Board } from '../src/board.js'

const count = (b, depth) => depth === 0 ? 1 : b.moves().reduce((n, m) => n + count(m.next, depth - 1), 0)

// Known counts of positions, from https://www.chessprogramming.org/Perft_Results
const known = [
  ['the start', undefined, [20, 400, 8902, 197281]],
  ['castling and pins', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039, 97862]],
  ['en passant', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238]],
  ['promotion', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', [6, 264, 9467]],
  ['promotion with check', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', [44, 1486, 62379]]
]
for (const [name, fen, counts] of known) {
  test(`legal moves: ${name}`, () => {
    counts.forEach((n, i) => assert.equal(count(new Board(fen), i + 1), n))
  })
}

test('knows when nobody can win', () => {
  const bare = rows => new Board(rows + ' w - - 0 1').bare()
  assert.ok(bare('8/8/4k3/8/8/3K4/8/8'))
  assert.ok(bare('8/8/4k3/8/8/3KN3/8/8'))
  assert.ok(!bare('8/8/4k3/8/8/3KP3/8/8'))
  assert.ok(!bare('8/8/4k3/8/8/3KR3/8/8'))
})
