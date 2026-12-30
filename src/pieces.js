// The chess pieces, drawn in a 60 by 60 box. One shape each, coloured by whose it is.
const FOOT = '<path d="M14 52q0-6 6-6h20q6 0 6 6v1q0 2-2 2H16q-2 0-2-2z"/>'
const SHAPES = {
  p: `<path d="M22 46q4-7 4-14h8q0 7 4 14z"/>${FOOT}<circle cx="30" cy="23" r="10"/>`,
  r: `<path d="M20 46l2-22h16l2 22z"/>${FOOT}<path d="M16 9q0-2 2-2h4q2 0 2 2v4h3V9q0-2 2-2h2q2 0 2 2v4h3V9q0-2 2-2h4q2 0 2 2v11q0 5-5 5H21q-5 0-5-5z"/>`,
  n: `${FOOT}<path d="M19 46c0-9 8-12 9-18-4 3-8 5-12 5-4 0-5-5-3-8l9-13 2-7 6 5c10 1 15 10 15 20 0 7-3 11-3 16z"/><circle class="dot" cx="26" cy="20" r="2.2"/>`,
  b: `<path d="M22 46q5-5 5-11h6q0 6 5 11z"/>${FOOT}<path d="M30 11c7 5 11 11 11 17 0 6-5 9-11 9s-11-3-11-9c0-6 4-12 11-17z"/><circle cx="30" cy="8" r="4"/><path class="line" d="M30 20v10M25 25h10"/>`,
  q: `<path d="M20 46q3-6 1-12h18q-2 6 1 12z"/>${FOOT}<path d="M17 35L10 15l10 8 10-14 10 14 10-8-7 20q-13 4-26 0z"/><circle cx="10" cy="14" r="3.6"/><circle cx="30" cy="8" r="3.6"/><circle cx="50" cy="14" r="3.6"/>`,
  k: `<path d="M20 46q3-6 1-12h18q-2 6 1 12z"/>${FOOT}<path d="M30 20c4-6 18-5 18 4 0 6-5 9-6 13q-12 3-24 0c-1-4-6-7-6-13 0-9 14-10 18-4z"/><path d="M27.500 4h5v4h4v5h-4v6h-5v-6h-4V8h4z"/>`
}
export function piece (letter) {
  const white = letter < 'a'
  return `<svg viewBox="0 0 60 60" class="${white ? 'white' : 'black'}" aria-hidden="true">${SHAPES[letter.toLowerCase()]}</svg>`
}
