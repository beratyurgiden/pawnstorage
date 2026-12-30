// The little game you get for poking Piyo too often. Photos fall, he eats them.
// Every photo makes him rounder. After ten he burps them out as chess pieces and is thin again.
import { piece } from './pieces.js'

const LIVES = 3, FULL = 10
const INK = '#1a1648', PAPER = '#fffdf6'
const FILLS = `<style>.white{fill:${PAPER}}.black{fill:#3a2478}.line{fill:none}.dot{stroke:none}.white .dot{fill:${INK}}.black .dot{fill:#fff}</style>`
const load = src => { const image = new Image(); image.src = src; return image }
const draw = letter => load('data:image/svg+xml,' + encodeURIComponent(piece(letter)
  .replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" `)
  .replace('>', '>' + FILLS)))
const any = list => list[Math.floor(Math.random() * list.length)]
const calm = matchMedia('(prefers-reduced-motion: reduce)')

let art
const getArt = () => art ??= {
  photo: load('pictures/photo.webp'),
  pieces: [...'pnbrqPNBRQ'].map(draw),
  face: Object.fromEntries(['idle', 'happy', 'chew', 'cry', 'proud'].map(f => [f, load(`pictures/piyo/${f}.webp`)]))
}

export const best = () => { try { return +localStorage.getItem('piyo-best') || 0 } catch { return 0 } }
const keep = n => { try { localStorage.setItem('piyo-best', n) } catch {} }

export function playCatch (box, done) {
  const { photo, pieces, face } = getArt()
  const canvas = box.querySelector('canvas'), pen = canvas.getContext('2d')
  const card = box.querySelector('.card'), title = card.querySelector('h2'), text = card.querySelector('p')
  const start = card.querySelector('button')
  let wide, high, unit, x, goal, lives, score, belly, falling, bits, words, time, next, hurt, mood, moodTo, last, frame
  let on = false, held = 0
  const listen = new AbortController(), hear = { signal: listen.signal }

  function measure () {
    const dots = Math.min(devicePixelRatio || 1, 2)
    wide = canvas.clientWidth; high = canvas.clientHeight
    canvas.width = wide * dots; canvas.height = high * dots
    pen.setTransform(dots, 0, 0, dots, 0, 0)
    unit = Math.min(wide / 390, 1.35, high / 560)
    x = goal = Math.min(wide, Math.max(0, x ?? wide / 2))
  }
  function reset () {
    x = goal = wide / 2
    lives = LIVES; score = belly = time = hurt = held = 0
    falling = []; bits = []; words = []; next = 0.3; mood = 'idle'; moodTo = 0
  }
  const size = () => (112 + belly * 5.5) * unit
  const ground = () => high - 46 * unit
  const feel = (now, long = 0.45) => { mood = now; moodTo = time + long }
  const word = (say, colour, at = ground() - size() - 14) => words.push({ say, colour, x, y: at, age: 0 })

  function drop () {
    const hard = Math.min(1, time / 70), dice = Math.random()
    const kind = time > 4 && dice < 0.2 + hard * 0.2 ? 'full' : dice > 0.9 ? 'piece' : 'photo'
    const edge = 40 * unit
    let at, tries = 0
    // Never put food right behind a warning: every photo can be caught.
    do at = edge + Math.random() * (wide - 2 * edge)
    while (++tries < 12 && falling.some(f => (f.kind === 'full') !== (kind === 'full') && f.y < high * 0.45 && Math.abs(f.x - at) < 105 * unit))
    falling.push({ kind, x: at, y: -50, turn: Math.random() - 0.5, spin: (Math.random() - 0.5) * 2.4, art: any(pieces), speed: high / (2.7 - hard * 1.35) * (0.9 + Math.random() * 0.2) })
    next = 0.95 - hard * 0.5
  }
  function burst (count, from) {
    for (let i = 0; i < count; i++) {
      const way = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, push = (260 + Math.random() * 380) * unit
      bits.push({ art: any(pieces), x, y: from, dx: Math.cos(way) * push, dy: Math.sin(way) * push, turn: 0, spin: (Math.random() - 0.5) * 12, age: 0 })
    }
  }
  function lose (say) {
    lives--
    hurt = 0.4
    feel('cry', 0.9)
    word(say, '#f0364a')
    navigator.vibrate?.(60)
    if (lives <= 0) end()
  }
  function eat (f) {
    if (f.kind === 'full') return lose('storage full')
    score += f.kind === 'piece' ? 3 : 1
    if (f.kind === 'photo') belly++
    if (belly >= FULL) {
      belly = 0
      score += 10
      feel('proud', 0.9)
      word('BURP +10', '#7a4fe0')
      return burst(26, ground() - size() * 0.6)
    }
    feel(f.kind === 'piece' ? 'happy' : 'chew')
    word(f.kind === 'piece' ? '+3' : any(['nom', 'yum', 'nom nom', '+1']), INK)
  }
  function step (dt) {
    time += dt
    if (held) goal += held * 620 * unit * dt
    const half = size() * 0.4
    goal = Math.max(half, Math.min(wide - half, goal))
    x += (goal - x) * (1 - Math.exp(-dt * 22))
    if ((next -= dt) <= 0) drop()
    const top = ground() - size() * 0.8
    for (const f of falling) {
      f.y += f.speed * dt
      f.turn += f.spin * dt
      if (!f.gone && f.y > top && f.y < ground() - 8 && Math.abs(f.x - x) < half + (f.kind === 'full' ? 4 : 20) * unit) { f.gone = true; eat(f) }
      if (!on) return
      if (!f.gone && f.y > ground()) {
        f.gone = true
        if (f.kind === 'photo') lose('missed one!')
        if (!on) return
      }
    }
    falling = falling.filter(f => !f.gone)
  }
  function drift (dt) {
    for (const b of bits) { b.age += dt; b.dy += 1100 * unit * dt; b.x += b.dx * dt; b.y += b.dy * dt; b.turn += b.spin * dt }
    for (const w of words) { w.age += dt; w.y -= 60 * unit * dt }
    bits = bits.filter(b => b.y < high + 60)
    words = words.filter(w => w.age < 0.9)
    hurt = Math.max(0, hurt - dt)
  }

  const put = (f, paint) => { pen.save(); pen.translate(f.x, f.y); pen.rotate(f.turn * 0.5); paint(); pen.restore() }
  function sheet (w, h, fill) {
    pen.fillStyle = fill; pen.strokeStyle = INK; pen.lineWidth = 4 * unit
    pen.beginPath(); pen.roundRect(-w / 2, -h / 2, w, h, 5 * unit); pen.fill(); pen.stroke()
  }
  function paint (now) {
    pen.clearRect(0, 0, wide, high)
    pen.save()
    if (hurt && !calm.matches) pen.translate(Math.sin(now / 18) * hurt * 22, 0)
    const side = wide / Math.max(6, Math.round(wide / 58)), floor = ground() - 6 * unit
    for (let i = -1; i * side < wide + side; i++) {
      pen.fillStyle = i & 1 ? '#9a74e6' : '#fff7ea'
      pen.fillRect(i * side, floor, side + 1, high - floor)
    }
    pen.fillStyle = INK; pen.fillRect(-40, floor, wide + 80, 5 * unit)
    for (const f of falling) put(f, () => {
      const u = unit
      if (f.kind === 'piece') return pen.drawImage(f.art, -29 * u, -29 * u, 58 * u, 58 * u)
      if (f.kind === 'photo') {
        sheet(54 * u, 58 * u, PAPER)
        if (photo.naturalWidth) pen.drawImage(photo, -21 * u, -23 * u, 42 * u, 38 * u)
        return
      }
      sheet(76 * u, 50 * u, '#f0364a')
      pen.fillStyle = '#fff'; pen.textAlign = 'center'; pen.font = `900 ${17 * u}px Grandstander`
      pen.fillText('STORAGE', 0, -2 * u, 66 * u); pen.fillText('FULL', 0, 17 * u)
    })
    const s = size(), still = calm.matches
    const bob = still ? 0 : Math.sin(now / 130) * 0.025, lean = still ? 0 : Math.max(-0.22, Math.min(0.22, (goal - x) / 260))
    const picture = face[time < moodTo || !on ? mood : 'idle']
    pen.save(); pen.translate(x, ground() + 6 * unit); pen.rotate(lean); pen.scale(1 + belly * 0.02 - bob, 1 + bob)
    if (picture.naturalWidth) pen.drawImage(picture, (still ? 0 : Math.floor(now / 140) % 3) * 480, 0, 480, 480, -s / 2, -s, s, s)
    pen.restore()
    for (const b of bits) put(b, () => pen.drawImage(b.art, -20 * unit, -20 * unit, 40 * unit, 40 * unit))
    pen.textAlign = 'center'; pen.lineJoin = 'round'
    for (const w of words) {
      pen.globalAlpha = Math.min(1, (0.9 - w.age) * 4)
      pen.font = `900 ${26 * unit}px Grandstander`
      pen.lineWidth = 7 * unit; pen.strokeStyle = PAPER; pen.fillStyle = w.colour
      const half = pen.measureText(w.say).width / 2 + 8, at = Math.max(half, Math.min(wide - half, w.x))
      pen.strokeText(w.say, at, w.y); pen.fillText(w.say, at, w.y)
    }
    pen.globalAlpha = 1
    pen.restore()
  }
  function hud () {
    box.querySelector('.score').textContent = score
    box.querySelector('.lives').textContent = '♥'.repeat(Math.max(0, lives)) + '♡'.repeat(LIVES - Math.max(0, lives))
    box.querySelector('.lives').setAttribute('aria-label', `${Math.max(0, lives)} lives left`)
  }
  function loop (now) {
    const dt = Math.min(0.04, (now - (last ?? now)) / 1000)
    last = now
    if (on) step(dt)
    drift(dt)
    hud()
    paint(now)
    frame = requestAnimationFrame(loop)
  }
  function end () {
    on = false
    const before = best()
    if (score > before) keep(score)
    title.textContent = score > before ? `${score}! New best!` : `${score} points`
    text.textContent = score > before ? 'Piyo is very proud of you. And very full.' : `Your best is ${before}. Piyo is still hungry.`
    start.textContent = 'Again'
    mood = score > before ? 'happy' : 'cry'
    // A finger that is still down must not press the button that appears under it.
    setTimeout(() => { if (!on && box.open) { card.hidden = false; start.focus() } }, 650)
  }

  const point = e => { if (on) goal = e.clientX - canvas.getBoundingClientRect().left }
  canvas.addEventListener('pointerdown', point, hear)
  canvas.addEventListener('pointermove', point, hear)
  box.addEventListener('keydown', e => {
    const way = { ArrowLeft: -1, ArrowRight: 1, a: -1, d: 1 }[e.key]
    if (way) { held = way; e.preventDefault() }
  }, hear)
  box.addEventListener('keyup', e => { if (['ArrowLeft', 'ArrowRight', 'a', 'd'].includes(e.key)) held = 0 }, hear)
  addEventListener('resize', measure, hear)
  start.addEventListener('click', () => { reset(); card.hidden = true; on = true; canvas.focus() }, hear)
  box.querySelector('.leave').addEventListener('click', () => box.close(), hear)
  box.addEventListener('close', () => { on = false; cancelAnimationFrame(frame); listen.abort(); done(score) }, hear)

  title.textContent = 'You poked him too much'
  text.textContent = 'Now he is hungry. Move left and right, catch the photos and dodge the storage warnings.'
  start.textContent = 'Feed Piyo'
  card.hidden = false
  box.showModal()
  measure(); reset()
  start.focus()
  frame = requestAnimationFrame(loop)
}
