// Any small file, with its name, made smaller first when that helps. And the password lock.
import { KINDS } from './parcel.js'

const pass = async (bytes, stream) =>
  new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer())

const withLength = parts => {
  const size = parts.reduce((n, p) => n + p.length, 0)
  const out = new Uint8Array(4 + size)
  new DataView(out.buffer).setUint32(0, size)
  let at = 4
  for (const p of parts) { out.set(p, at); at += p.length }
  return out
}
const inside = bytes => {
  const size = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0)
  if (size > bytes.length - 4) throw new Error('This does not fit together')
  return bytes.subarray(4, 4 + size)
}

export async function packFile (name, bytes) {
  let label = new TextEncoder().encode(name)
  if (label.length > 255) label = new TextEncoder().encode('file')
  const small = await pass(bytes, new CompressionStream('deflate-raw'))
  const squeezed = small.length < bytes.length
  return withLength([Uint8Array.of(squeezed ? 1 : 0, label.length), label, squeezed ? small : bytes])
}

export async function openFile (packed) {
  const b = inside(packed)
  const name = new TextDecoder().decode(b.subarray(2, 2 + b[1]))
  const body = b.slice(2 + b[1])
  return { name, bytes: b[0] ? await pass(body, new DecompressionStream('deflate-raw')) : body }
}

async function keyFrom (password, salt) {
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 }, raw,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

export async function lock (kind, bytes, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12))
  const open = new Uint8Array(1 + bytes.length)
  open[0] = kind
  open.set(bytes, 1)
  const shut = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFrom(password, salt), open)
  return { kind: KINDS.locked, bytes: withLength([salt, iv, new Uint8Array(shut)]) }
}

// Throws when the password is wrong.
export async function unlock (packed, password) {
  const b = inside(packed)
  const open = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(16, 28) },
    await keyFrom(password, b.slice(0, 16)), b.slice(28)))
  return { kind: open[0], bytes: open.slice(1) }
}
