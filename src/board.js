// The rules of chess: which moves are legal, and what the board looks like after one.
// Squares are 0..63, a8 = 0, h1 = 63. Pieces are letters as in FEN, '' is empty.

const FILES = 'abcdefgh'
export const nameOf = s => FILES[s & 7] + (8 - (s >> 3))
export const squareOf = n => FILES.indexOf(n[0]) + (8 - +n[1]) * 8

const ROOK = [[1, 0], [-1, 0], [0, 1], [0, -1]]
const BISHOP = [[1, 1], [1, -1], [-1, 1], [-1, -1]]
const QUEEN = [...ROOK, ...BISHOP]
const KNIGHT = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]

// For every square: the squares a knight or king reaches, and the lines the others slide along.
const step = (s, [dx, dy]) => {
  const x = (s & 7) + dx, y = (s >> 3) + dy
  return x < 0 || x > 7 || y < 0 || y > 7 ? -1 : y * 8 + x
}
const all = [...Array(64).keys()]
const jumps = dirs => all.map(s => dirs.map(d => step(s, d)).filter(t => t >= 0))
const lines = dirs => all.map(s => dirs.map(d => {
  const line = []
  for (let t = step(s, d); t >= 0; t = step(t, d)) line.push(t)
  return line
}).filter(l => l.length))
const knightTo = jumps(KNIGHT), kingTo = jumps(QUEEN)
const rookLines = lines(ROOK), bishopLines = lines(BISHOP), queenLines = lines(QUEEN)

const isWhite = p => p !== '' && p < 'a'
// Moving from or to one of these squares ends a right to castle.
const CASTLE = { 60: 'KQ', 63: 'K', 56: 'Q', 4: 'kq', 7: 'k', 0: 'q' }

export class Board {
  constructor (fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1') {
    const [rows, turn, castle, ep] = fen.split(' ')
    this.at = []
    for (const c of rows.replaceAll('/', '')) {
      if (c >= '1' && c <= '8') for (let i = 0; i < +c; i++) this.at.push('')
      else this.at.push(c)
    }
    this.white = turn === 'w'
    this.castle = castle === '-' ? '' : castle
    this.ep = ep === '-' ? -1 : squareOf(ep)
  }

  copy () {
    const b = Object.create(Board.prototype)
    b.at = this.at.slice()
    b.white = this.white
    b.castle = this.castle
    b.ep = this.ep
    return b
  }

  attacked (s, byWhite) {
    const at = this.at
    const is = (t, l) => at[t] === (byWhite ? l.toUpperCase() : l)
    for (const t of knightTo[s]) if (is(t, 'n')) return true
    for (const t of kingTo[s]) if (is(t, 'k')) return true
    const back = byWhite ? 1 : -1
    for (const dx of [-1, 1]) {
      const t = step(s, [dx, back])
      if (t >= 0 && is(t, 'p')) return true
    }
    for (const [set, l] of [[rookLines, 'r'], [bishopLines, 'b']]) {
      for (const line of set[s]) {
        for (const t of line) {
          if (at[t] === '') continue
          if (is(t, l) || is(t, 'q')) return true
          break
        }
      }
    }
    return false
  }

  inCheck (white = this.white) {
    return this.attacked(this.at.indexOf(white ? 'K' : 'k'), !white)
  }

  // Moves that follow how the pieces go, before asking whether the king is safe.
  * loose () {
    const { at, white } = this
    for (let s = 0; s < 64; s++) {
      const p = at[s]
      if (p === '' || isWhite(p) !== white) continue
      const kind = p.toLowerCase()
      if (kind === 'p') { yield * this.pawn(s); continue }
      if (kind === 'n' || kind === 'k') {
        for (const t of (kind === 'n' ? knightTo : kingTo)[s]) {
          if (at[t] === '' || isWhite(at[t]) !== white) yield { from: s, to: t }
        }
        if (kind === 'k') yield * this.castling(s)
        continue
      }
      for (const line of (kind === 'r' ? rookLines : kind === 'b' ? bishopLines : queenLines)[s]) {
        for (const t of line) {
          if (at[t] === '') { yield { from: s, to: t }; continue }
          if (isWhite(at[t]) !== white) yield { from: s, to: t }
          break
        }
      }
    }
  }

  * pawn (s) {
    const { at, white } = this
    const up = white ? -8 : 8
    const row = s >> 3
    const put = function * (to) {
      if (to < 8 || to > 55) for (const promo of 'qrbn') yield { from: s, to, promo }
      else yield { from: s, to }
    }
    if (at[s + up] === '') {
      yield * put(s + up)
      if (row === (white ? 6 : 1) && at[s + 2 * up] === '') yield { from: s, to: s + 2 * up }
    }
    for (const dx of [-1, 1]) {
      const t = step(s, [dx, white ? -1 : 1])
      if (t < 0) continue
      if (t === this.ep || (at[t] !== '' && isWhite(at[t]) !== white)) yield * put(t)
    }
  }

  * castling (s) {
    const { at, white } = this
    const home = white ? 60 : 4
    if (s !== home || this.attacked(home, !white)) return
    if (this.castle.includes(white ? 'K' : 'k') && at[home + 1] === '' && at[home + 2] === '' &&
      !this.attacked(home + 1, !white)) yield { from: s, to: home + 2 }
    if (this.castle.includes(white ? 'Q' : 'q') && at[home - 1] === '' && at[home - 2] === '' && at[home - 3] === '' &&
      !this.attacked(home - 1, !white)) yield { from: s, to: home - 2 }
  }

  after ({ from, to, promo }) {
    const b = this.copy()
    const at = b.at, p = at[from], kind = p.toLowerCase()
    at[to] = promo ? (this.white ? promo.toUpperCase() : promo) : p
    at[from] = ''
    if (kind === 'p' && to === this.ep) at[to + (this.white ? 8 : -8)] = ''
    if (kind === 'k' && Math.abs(to - from) === 2) {
      const [rook, beside] = to > from ? [to + 1, to - 1] : [to - 2, to + 1]
      at[beside] = at[rook]
      at[rook] = ''
    }
    for (const s of [from, to]) for (const c of CASTLE[s] ?? '') b.castle = b.castle.replace(c, '')
    b.ep = kind === 'p' && Math.abs(to - from) === 16 ? (from + to) / 2 : -1
    b.white = !this.white
    return b
  }

  // Every legal move, each with the board it leads to.
  moves () {
    const found = []
    for (const m of this.loose()) {
      const next = this.after(m)
      if (!next.inCheck(this.white)) found.push({ ...m, next })
    }
    return found
  }

  stuck () {
    for (const m of this.loose()) if (!this.after(m).inCheck(this.white)) return false
    return true
  }

  // Too few pieces left for anyone to win: a bare king against a king and at most one knight or bishop,
  // or only bishops that all stand on one colour.
  bare () {
    const rest = []
    for (let s = 0; s < 64; s++) if (this.at[s] !== '' && !'kK'.includes(this.at[s])) rest.push(s)
    if (rest.length <= 1) return rest.every(s => 'nNbB'.includes(this.at[s]))
    const shade = s => ((s >> 3) + s) & 1
    return rest.every(s => 'bB'.includes(this.at[s]) && shade(s) === shade(rest[0]))
  }

  key () {
    return this.at.map(p => p || '.').join('') + this.white + this.castle + this.ep
  }
}
