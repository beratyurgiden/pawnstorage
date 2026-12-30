// Moves as people write them (Nf3, exd5, O-O), and the text file chess programs share them in.
import { nameOf } from './board.js'

export function write (board, move, moves = board.moves()) {
  const { from, to, promo, next } = move
  const kind = board.at[from].toUpperCase()
  let text
  if (kind === 'K' && Math.abs(to - from) === 2) text = to > from ? 'O-O' : 'O-O-O'
  else {
    const takes = board.at[to] !== '' || (kind === 'P' && to === board.ep)
    if (kind === 'P') text = takes ? nameOf(from)[0] : ''
    else {
      text = kind
      const twins = moves.filter(m => m.to === to && m.from !== from && board.at[m.from] === board.at[from])
      if (twins.length) {
        const [file, row] = nameOf(from)
        if (twins.every(m => nameOf(m.from)[0] !== file)) text += file
        else if (twins.every(m => nameOf(m.from)[1] !== row)) text += row
        else text += file + row
      }
    }
    text += (takes ? 'x' : '') + nameOf(to) + (promo ? '=' + promo.toUpperCase() : '')
  }
  if (next.inCheck()) text += next.stuck() ? '#' : '+'
  return text
}

const plain = san => san.replace(/[+#!?=]/g, '').replace(/^0-0-0$/, 'O-O-O').replace(/^0-0$/, 'O-O')

export function read (board, san, moves = board.moves()) {
  const wanted = plain(san)
  const exact = moves.find(m => plain(write(board, m, moves)) === wanted)
  if (exact) return exact
  // Some programs name the starting square when they need not: Ngf3, Ng1f3, e2e4.
  const p = /^([KQRBN]?)([a-h]?)([1-8]?)x?([a-h][1-8])([QRBN]?)$/i.exec(wanted)
  if (!p) return
  const fits = moves.filter(m => nameOf(m.to) === p[4] &&
    board.at[m.from].toUpperCase() === (p[1] || 'P') &&
    (!p[2] || nameOf(m.from)[0] === p[2]) && (!p[3] || nameOf(m.from)[1] === p[3]) &&
    (m.promo ?? '') === p[5].toLowerCase())
  return fits.length === 1 ? fits[0] : undefined
}

export function toPgn (sans, round) {
  const head = [['Event', 'Pawnstorage'], ['Site', '?'], ['Date', '????.??.??'], ['Round', round], ['White', '?'], ['Black', '?'], ['Result', '*']]
  const words = sans.map((s, i) => i % 2 ? s : `${i / 2 + 1}. ${s}`).concat('*').join(' ').split(' ')
  const rows = ['']
  for (const w of words) {
    if (rows.at(-1).length + w.length > 78) rows.push('')
    rows[rows.length - 1] += (rows.at(-1) && ' ') + w
  }
  return head.map(([k, v]) => `[${k} "${v}"]`).join('\n') + '\n\n' + rows.join('\n') + '\n'
}

// Any PGN text, one game or many, to lists of moves. Clocks, comments and side lines are skipped.
export function fromPgn (text) {
  const games = []
  let game = []
  const close = () => { if (game.length) games.push(game); game = [] }
  let depth = 0
  const parts = /\{[^}]*\}|;[^\n]*|^\s*\[[^\n]*\]\s*$|\(|\)|\$\d+|(?:1-0|0-1|1\/2-1\/2|\*)(?=\s|$)|\d+\.(?:\.\.)?|[^\s(){};]+/gm
  for (const [raw] of text.matchAll(parts)) {
    const t = raw.trim()
    if (t[0] === '{' || t[0] === ';' || t[0] === '$') continue
    if (t[0] === '[') { close(); depth = 0; continue }
    if (t === '(') { depth++; continue }
    if (t === ')') { depth = Math.max(0, depth - 1); continue }
    if (depth) continue
    if (/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t)) { close(); continue }
    if (/^\d+\./.test(t)) { if (t === '1.') close(); continue }
    if (/^\.+$/.test(t)) continue
    game.push(t)
  }
  close()
  return games
}
