// The page. Everything happens in the browser: nothing you hand over is sent anywhere.
import { BoardView } from './boardview.js'
import { KINDS, Shelf, cut, fromGame, toGame } from './parcel.js'
import { TILE, drawPicture, packPicture, sizeFor } from './picture.js'
import { fromPgn, toPgn } from './pgn.js'
import { lock, openFile, packFile, unlock } from './file.js'

const $ = id => document.getElementById(id)
const MOST = 64 * 1024 // bytes in a file; more would be thousands of games
const board = new BoardView($('board'))
const canvas = $('canvas'), pen = canvas.getContext('2d')
const breathe = () => new Promise(resolve => setTimeout(resolve))
const say = (text, mood) => { $('say').textContent = text; if (mood) feel(mood) }
// Every face is three drawings side by side; showing them in turn makes the lines wobble.
const FACES = { idle: 'idle', hungry: 'eat', chew: 'chew', proud: 'proud', happy: 'happy', sad: 'cry', bored: 'sulk' }
for (const name of Object.values(FACES)) new Image().src = `pictures/piyo/${name}.webp`
let mood
function feel (now) {
  if (now === mood) return
  mood = now
  $('piyo').className = now
  $('piyo').style.backgroundImage = `url(pictures/piyo/${FACES[now]}.webp)`
}

let tab = 'hide'
let job = 0 // goes up when something new starts, so that what was going on can stop
const hidden = { games: [], kind: 0, count: 0, source: null, at: 0 }
let shelf = new Shelf(), came = new Map(), result = null

// ---- the picture, and one button per game on top of it

function clear () {
  canvas.width = canvas.height = 64
  $('tiles').replaceChildren()
  $('under').textContent = $('moves').textContent = '\u00a0'
}

function layTiles (kind, count, click) {
  const picture = kind === KINDS.picture && sizeFor(count)
  const many = picture ? count - 1 : count, wide = picture ? picture / TILE.w : Math.ceil(Math.sqrt(count))
  $('tiles').className = picture ? '' : 'pieces'
  $('tiles').style.gridTemplateColumns = `repeat(${wide}, 1fr)`
  $('tiles').replaceChildren(...Array.from({ length: many }, (_, i) => {
    const b = document.createElement('button'), index = picture ? i + 1 : i
    b.dataset.index = index
    b.setAttribute('aria-label', `Game ${index + 1}`)
    b.onclick = () => click(index)
    return b
  }))
}
const tile = index => $('tiles').querySelector(`[data-index="${index}"]`)
const mark = index => {
  $('tiles').querySelector('.now')?.classList.remove('now')
  tile(index)?.classList.add('now')
}
function draw (pieces, count) {
  const drawn = drawPicture(pieces, count)
  if (!drawn) return
  canvas.width = canvas.height = drawn.size
  pen.putImageData(new ImageData(drawn.rgba, drawn.size), 0, 0)
}

const holds = (kind, index, count) => index >= count
  ? 'a spare: it can stand in for a lost game'
  : kind === KINDS.picture ? (index ? 'the marked piece of the photo' : 'the colours') : `piece ${index + 1} of the file`

function watch (sans, index, info, time) {
  mark(index)
  $('under').textContent = `Game ${index + 1} of ${info.total}: ${holds(info.kind, index, info.count)}`
  return board.play(sans, time, n => { $('moves').textContent = n ? sans.slice(Math.max(0, n - 7), n).join('  ') : '\u00a0' })
}

// ---- hiding

const ready = yes => { for (const id of ['two', 'three']) { $(id).classList.toggle('wait', !yes); $(id).inert = !yes } }

async function dotsOf (source, size) {
  const c = new OffscreenCanvas(size, size), p = c.getContext('2d')
  const side = Math.min(source.width, source.height)
  p.fillStyle = '#fffdf6'
  p.fillRect(0, 0, size, size)
  p.imageSmoothingQuality = 'high'
  p.drawImage(source, (source.width - side) / 2, (source.height - side) / 2, side, side, 0, 0, size, size)
  return p.getImageData(0, 0, size, size).data
}

const wish = () => $('size').value + ' ' + $('password').value

const wait = time => new Promise(resolve => setTimeout(resolve, time))
// The picture flies into his mouth.
async function bite (picture) {
  const c = $('bite'), side = Math.min(picture.width, picture.height)
  c.getContext('2d').drawImage(picture, (picture.width - side) / 2, (picture.height - side) / 2, side, side, 0, 0, 64, 64)
  c.hidden = false
  await c.animate([
    { transform: 'translate(230px, -40px) rotate(14deg)', opacity: 0 },
    { transform: 'translate(120px, -30px) rotate(-8deg)', opacity: 1, offset: 0.4 },
    { transform: 'translate(0, 32px) rotate(20deg) scale(.12)' }
  ], { duration: 900, easing: 'ease-in' }).finished.catch(() => {})
  c.hidden = true
}

async function hide (blob, name, example = false) {
  const mine = ++job
  board.stop()
  hidden.source = [blob, name, example]
  hidden.wish = wish()
  ready(false)
  const picture = await createImageBitmap(blob).catch(() => null)
  if (mine !== job) return
  if (!picture && blob.size > MOST) return say(`Too big for my mouth. Up to ${MOST / 1024} KB, please.`, 'sad')
  say('Aaaah…', 'hungry')
  const chewed = picture ? bite(picture) : wait(500)
  let kind, bytes
  if (picture) {
    kind = KINDS.picture
    bytes = packPicture(await dotsOf(picture, +$('size').value), +$('size').value)
  } else {
    kind = KINDS.file
    bytes = await packFile(name, new Uint8Array(await blob.arrayBuffer()))
  }
  const plain = { kind, bytes }
  if ($('password').value) ({ kind, bytes } = await lock(kind, bytes, $('password').value))
  if (mine !== job) return
  await chewed
  if (mine !== job) return
  say('Nom nom nom.', 'chew')
  const full = wait(1300), cuts = cut(kind, bytes), count = Math.ceil(bytes.length / 64), games = []
  clear()
  if (plain.kind === KINDS.picture) draw(new Map(cut(plain.kind, plain.bytes).map((p, i) => [i, p.slice(7, 71)])), plain.bytes.length / 64)
  layTiles(kind, count, i => show(i))
  if (kind === KINDS.locked && picture) $('tiles').replaceChildren()
  for (const c of cuts) {
    games.push(toGame(c))
    if (games.length % 4 === 0) { await breathe() }
    if (mine !== job) return
  }
  await full
  if (mine !== job) return
  Object.assign(hidden, { games, kind, count })
  const locked = kind === KINDS.locked ? ', locked' : ''
  say(example ? `Burp. This photo is now ${games.length} chess games. Your turn!` : `Burp. ${picture ? 'Your photo' : name} is now ${games.length} chess games${locked}.`, 'proud')
  ready(true)
  show(kind === KINDS.picture ? 1 : 0, true)
}

async function show (index, on = false) {
  const mine = on ? job : ++job
  for (let i = index; i < hidden.games.length; i++) {
    hidden.at = i
    const whole = await watch(hidden.games[i], i, { ...hidden, total: hidden.games.length }, i === index ? 9000 : 2500)
    if (!whole || mine !== job) return
  }
}

// ---- getting back

function status () {
  const lost = shelf.lost().length
  $('take').hidden = true
  if (!shelf.pieces.size) return
  if (!lost) return finish()
  say(`${shelf.count - lost} of ${shelf.count} pieces are here. ${lost} to go.`, 'sad')
}

async function finish () {
  $('unlock').hidden = shelf.kind !== KINDS.locked
  if (shelf.kind === KINDS.locked) return say('All here, but it is locked. What is the word?', 'bored')
  await reveal(shelf.kind, shelf.bytes())
}

async function reveal (kind, bytes) {
  if (kind === KINDS.picture) {
    const count = bytes.length / 64
    draw(new Map(Array.from({ length: count }, (_, i) => [i, bytes.slice(i * 64, i * 64 + 64)])), count)
    if (shelf.kind === KINDS.locked) $('tiles').replaceChildren()
    result = { name: 'photo.png', blob: await new Promise(resolve => canvas.toBlob(resolve)) }
    say('There it is! Out of nothing but chess moves.', 'happy')
  } else {
    const file = await openFile(bytes).catch(() => null)
    if (!file) return say('The pieces are all here, but they do not make a file.', 'sad')
    result = { name: file.name.replace(/[\\/]/g, '_'), blob: new Blob([file.bytes]) }
    say(`${result.name} is back, ${file.bytes.length} bytes.`, 'happy')
  }
  $('take').hidden = false
}

function empty () {
  job++
  board.stop()
  shelf = new Shelf()
  came = new Map()
  result = null
  $('paste').value = ''
  $('unlock').hidden = $('take').hidden = true
  clear()
  if (tab === 'back') say('Got my games?', 'idle')
}

async function bring (text) {
  const mine = ++job, here = shelf
  const fresh = []
  let just = 0, again = 0, other = 0
  for (const sans of fromPgn(text)) {
    const piece = fromGame(sans)
    if (!piece) { just++; continue }
    const first = !shelf.pieces.size && !fresh.length
    if (first) Object.assign(shelf, { kind: piece.kind, id: piece.id, count: piece.count })
    if (piece.id !== shelf.id || piece.kind !== shelf.kind || piece.count !== shelf.count) other++
    else if (came.has(piece.index)) again++
    else { came.set(piece.index, sans); fresh.push([sans, piece]) }
    if ((fresh.length + just) % 8 === 0) await breathe()
    if (here !== shelf) return
  }
  if (!fresh.length) {
    return say(other ? 'That is from another meal. Start over to open it.'
      : again ? 'That one is here already.' : just ? 'Just a chess game. Tastes like nothing.' : 'No chess games in there.', 'bored')
  }
  if (!$('tiles').children.length) {
    layTiles(shelf.kind, shelf.count, i => { if (came.has(i)) { job++; look(i) } })
    for (const b of $('tiles').children) b.classList.add('lost')
  }
  const info = { kind: shelf.kind, count: shelf.count, total: shelf.count + Math.ceil(shelf.count / 8) }
  say(fresh.length > 1 ? 'Oh, I know these…' : 'Oh, I know this one…', 'chew')
  // One game is worth watching. Forty have to hurry.
  const time = fresh.length === 1 ? 2500 : Math.max(60, Math.min(700, 24000 / fresh.length))
  for (const [sans, piece] of fresh) {
    if (mine === job) await watch(sans, piece.index, info, time)
    if (here !== shelf) return // started over meanwhile
    shelf.add(piece)
    tile(piece.index)?.classList.remove('lost')
    if (shelf.kind === KINDS.picture) draw(shelf.pieces, shelf.count)
  }
  const mended = shelf.lost().length ? shelf.mend() : []
  for (const i of mended) { tile(i)?.classList.remove('lost'); tile(i)?.classList.add('mended') }
  if (mended.length && shelf.kind === KINDS.picture) draw(shelf.pieces, shelf.count)
  await status()
  if (mended.length) say(`${$('say').textContent} ${mended.length} lost ${mended.length > 1 ? 'games' : 'game'} worked out from the spares.`)
}
const look = i => watch(came.get(i), i, { kind: shelf.kind, count: shelf.count, total: shelf.count + Math.ceil(shelf.count / 8) }, 9000)

// ---- buttons

function go (to) {
  if (to === tab) return
  tab = to
  for (const t of ['hide', 'back']) {
    $(t).hidden = t !== to
    $('tab-' + t).setAttribute('aria-selected', t === to)
  }
  empty()
  if (to === 'hide' && hidden.source) hide(...hidden.source)
}
$('tab-hide').onclick = () => go('hide')
$('tab-back').onclick = () => go('back')

const hideFile = file => hide(file, file.name)
const sample = async () => hide(await (await fetch('pictures/photo.webp')).blob(), 'photo.webp', true)
$('pick').onchange = e => { if (e.target.files[0]) { hideFile(e.target.files[0]); lookAtIt() } e.target.value = '' }
// Leaving the password box also counts as a change, so only start again when something is different.
$('size').onchange = $('password').onchange = () => { if (hidden.source && hidden.wish !== wish()) hide(...hidden.source) }

const save = (blob, name) => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
const allGames = () => hidden.games.map((g, i) => toPgn(g, i + 1)).join('\n')
const copy = async (text, what) => {
  try { await navigator.clipboard.writeText(text); say(`${what} copied.`) } catch { say('The browser did not allow copying. Save as .pgn works.') }
}
$('copy-one').onclick = () => copy(toPgn(hidden.games[hidden.at], hidden.at + 1), `Game ${hidden.at + 1}`)
// On a phone the photo is further down the page.
const lookAtIt = () => { if (innerWidth <= 620) $('frame').scrollIntoView({ behavior: 'smooth', block: 'center' }) }
$('now').onclick = () => { const text = allGames(); go('back'); bring(text); lookAtIt() }
$('save').onclick = () => save(new Blob([allGames()]), 'games.pgn')

$('paste').onpaste = e => {
  e.preventDefault()
  const text = e.clipboardData.getData('text')
  $('paste').value = text
  bring(text)
}
$('paste').onchange = () => { if ($('paste').value.trim()) bring($('paste').value) }
$('open').onchange = async e => { if (e.target.files[0]) bring(await e.target.files[0].text()); e.target.value = '' }
$('again').onclick = empty
$('take').onclick = () => save(result.blob, result.name)
$('unlock').onsubmit = async e => {
  e.preventDefault()
  say('Hmm…', 'chew')
  let open
  try { open = await unlock(shelf.bytes(), $('key').value) } catch { return say('Wrong password.', 'sad') }
  $('unlock').hidden = true
  await reveal(open.kind, open.bytes)
}

addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('drop') })
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('drop') })
addEventListener('drop', async e => {
  e.preventDefault()
  document.body.classList.remove('drop')
  const file = e.dataTransfer.files[0]
  if (!file) return
  if (tab === 'hide') hideFile(file)
  else bring(await file.text())
})

// He does not mind being poked.
$('piyo').onclick = () => {
  if (mood === 'chew' || mood === 'hungry') return
  const was = mood
  feel('happy')
  setTimeout(() => { if (mood === 'happy') feel(was) }, 1200)
}

feel('idle')
sample()
