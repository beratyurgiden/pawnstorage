// Cuts what you hand over into pieces of 64 bytes, one per game, and puts them back together.
// Every game says what it is part of and which piece it holds, so the order does not matter.
// For every eight games there is a spare one: it can stand in for any one of them.
import { bytesToMoves, movesToBytes } from './game.js'

export const SIZE = 64
const HEAD = 7, CHECK = 4, GROUP = 8
export const KINDS = { picture: 1, file: 2, locked: 3 }

const table = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = n & 1 ? n >>> 1 ^ 0xedb88320 : n >>> 1
  return n
})
function crc (bytes) {
  let c = ~0
  for (const b of bytes) c = table[(c ^ b) & 255] ^ c >>> 8
  return ~c >>> 0
}

export const groupsFor = count => Math.ceil(count / GROUP)

// The pieces, spares last. Neighbours are in different groups, so a run of lost games can be made up for.
export function cut (kind, bytes) {
  const count = Math.ceil(bytes.length / SIZE), groups = groupsFor(count)
  if (count + groups > 65535) throw new Error('Too big')
  const pieces = Array.from({ length: count + groups }, () => new Uint8Array(SIZE))
  for (let i = 0; i < count; i++) {
    pieces[i].set(bytes.subarray(i * SIZE, (i + 1) * SIZE))
    const spare = pieces[count + i % groups]
    for (let k = 0; k < SIZE; k++) spare[k] ^= pieces[i][k]
  }
  const id = crc(bytes) & 65535
  return pieces.map((data, index) => {
    const out = new Uint8Array(HEAD + SIZE + CHECK)
    const view = new DataView(out.buffer)
    out[0] = kind
    view.setUint16(1, id)
    view.setUint16(3, index)
    view.setUint16(5, count)
    out.set(data, HEAD)
    view.setUint32(HEAD + SIZE, crc(out.subarray(0, HEAD + SIZE)))
    return out
  })
}

export const toGame = bytesToMoves

// What one game holds, or null when it is just a game.
export function fromGame (sans) {
  const bytes = movesToBytes(sans)
  if (!bytes || bytes.length !== HEAD + SIZE + CHECK) return null
  const view = new DataView(bytes.buffer, bytes.byteOffset)
  if (view.getUint32(HEAD + SIZE) !== crc(bytes.subarray(0, HEAD + SIZE))) return null
  const kind = bytes[0], id = view.getUint16(1), index = view.getUint16(3), count = view.getUint16(5)
  if (kind < 1 || kind > 3 || !count || index >= count + groupsFor(count)) return null
  return { kind, id, index, count, data: bytes.slice(HEAD, HEAD + SIZE) }
}

// Collects games as they come in. All of them have to belong to the same parcel.
export class Shelf {
  constructor () { this.pieces = new Map() }

  add (piece) {
    if (!this.pieces.size) Object.assign(this, { kind: piece.kind, id: piece.id, count: piece.count })
    if (piece.id !== this.id || piece.kind !== this.kind || piece.count !== this.count) return 'other'
    if (this.pieces.has(piece.index)) return 'again'
    this.pieces.set(piece.index, piece.data)
    return 'new'
  }

  // Works out lost pieces from the spares and returns which ones it got back.
  mend () {
    const groups = groupsFor(this.count), mended = []
    for (let g = 0; g < groups; g++) {
      const members = []
      for (let i = g; i < this.count; i += groups) members.push(i)
      const lost = members.filter(i => !this.pieces.has(i))
      if (lost.length !== 1 || !this.pieces.has(this.count + g)) continue
      const data = this.pieces.get(this.count + g).slice()
      for (const i of members) if (i !== lost[0]) this.pieces.get(i).forEach((b, k) => { data[k] ^= b })
      this.pieces.set(lost[0], data)
      mended.push(lost[0])
    }
    return mended
  }

  lost () {
    return [...Array(this.count ?? 0).keys()].filter(i => !this.pieces.has(i))
  }

  bytes () {
    const out = new Uint8Array(this.count * SIZE)
    for (let i = 0; i < this.count; i++) if (this.pieces.has(i)) out.set(this.pieces.get(i), i * SIZE)
    return out
  }
}
