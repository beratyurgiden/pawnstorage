// Shows a board and lets the pieces slide from one position to the next.
import { Board } from './board.js'
import { read } from './pgn.js'
import { piece } from './pieces.js'

const START = new Board()

export class BoardView {
  constructor (root) {
    this.root = root
    root.innerHTML = '<i class="mark"></i><i class="mark"></i>'
    this.marks = [...root.querySelectorAll('.mark')]
    this.on = new Map()
    this.turn = 0
    this.show(START)
  }

  put (el, s) { el.style.transform = `translate(${(s & 7) * 100}%, ${(s >> 3) * 100}%)` }

  show (board, move) {
    const left = [], come = []
    for (let s = 0; s < 64; s++) {
      const has = this.on.get(s)
      if ((has?.letter ?? '') === board.at[s]) continue
      if (has) { left.push(has); this.on.delete(s) }
      if (board.at[s]) come.push(s)
    }
    for (const s of come) {
      const letter = board.at[s]
      const i = left.findIndex(p => p.letter === letter)
      let p = left.splice(i, i < 0 ? 0 : 1)[0]
      if (!p) {
        p = { letter, el: document.createElement('b') }
        p.el.innerHTML = piece(letter)
        this.root.append(p.el)
      }
      this.on.set(s, p)
      this.put(p.el, s)
    }
    for (const p of left) p.el.remove()
    this.marks.forEach((m, i) => {
      m.hidden = !move
      if (move) this.put(m, i ? move.to : move.from)
    })
  }

  stop () { this.turn++ }

  // Plays a game in about `time` ms, skipping positions when that is too fast to see. False if interrupted.
  async play (sans, time, said = () => {}) {
    const turn = ++this.turn
    let board = START
    const list = [[board]]
    for (const san of sans) {
      const move = read(board, san)
      list.push([board = move.next, move])
    }
    this.root.style.setProperty('--slide', Math.min(180, time / sans.length) + 'ms')
    const begin = performance.now()
    for (let shown = -1; shown < sans.length;) {
      const now = Math.min(sans.length, Math.floor((performance.now() - begin) / time * sans.length))
      if (now !== shown) { this.show(...list[now]); said(now) }
      shown = now
      await new Promise(resolve => setTimeout(resolve, 16))
      if (turn !== this.turn) return false
    }
    return true
  }
}
