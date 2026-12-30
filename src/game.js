// A handful of bytes as one chess game, and back.
//
// The bytes are one big number. On every turn the legal moves are put in alphabetical order;
// the number divided by how many there are leaves a remainder, and that is the move to play.
// Reading goes the other way: which move was it, out of how many?
import { Board, nameOf } from './board.js'
import { write, read } from './pgn.js'

const order = m => nameOf(m.from) + nameOf(m.to) + (m.promo ?? '')

// The moves to choose from. One that would end the game is left out: there may be more to say.
function choices (moves) {
  return moves.filter(m => !m.next.stuck() && !m.next.bare())
    .sort((a, b) => order(a) < order(b) ? -1 : 1)
}

// Stirs the bytes so that every game looks different. It is no lock: the seed travels with the game.
function stir (bytes, seed) {
  let x = (seed + 1) * 0x9e3779b1 >>> 0
  return bytes.map(b => {
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5
    return b ^ (x >>> 24)
  })
}

const toNumber = bytes => bytes.reduce((n, b) => n << 8n | BigInt(b), 0n)

function play (number) {
  let board = new Board()
  const sans = [], seen = new Map()
  while (number > 0n) {
    const moves = board.moves(), open = choices(moves)
    if (!open.length) return
    const many = BigInt(open.length)
    const move = open[Number(number % many)]
    number /= many
    sans.push(write(board, move, moves))
    board = move.next
    // A position seen three times is a draw on some sites, so such a game is thrown away.
    const times = (seen.get(board.key()) ?? 0) + 1
    if (times > 2) return
    seen.set(board.key(), times)
  }
  return sans
}

export function bytesToMoves (bytes) {
  for (let seed = 0; seed < 256; seed++) {
    // The 1 in front keeps zeros at the start from getting lost.
    const sans = play(toNumber(Uint8Array.of(1, seed, ...stir(bytes, seed))))
    if (sans) return sans
  }
  throw new Error('No game found for these bytes')
}

// null when the moves are no legal game, or one that carries nothing.
export function movesToBytes (sans) {
  let board = new Board()
  const digits = []
  for (const san of sans) {
    const moves = board.moves(), move = read(board, san, moves)
    if (!move) return null
    const open = choices(moves), at = open.indexOf(move)
    if (at < 0) return null
    digits.push([BigInt(at), BigInt(open.length)])
    board = move.next
  }
  let number = 0n
  for (const [at, many] of digits.reverse()) number = number * many + at
  const hex = number.toString(16)
  if (hex.length % 2 === 0 || hex[0] !== '1') return null
  const bytes = Uint8Array.from(hex.slice(1).match(/../g) ?? [], h => parseInt(h, 16))
  return bytes.length ? stir(bytes.slice(1), bytes[0]) : null
}
