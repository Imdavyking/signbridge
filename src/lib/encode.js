const MORSE = {a:'.-',b:'-...',c:'-.-.',d:'-..',e:'.',f:'..-.',g:'--.',h:'....',i:'..',j:'.---',k:'-.-',l:'.-..',m:'--',n:'-.',o:'---',p:'.--.',q:'--.-',r:'.-.',s:'...',t:'-',u:'..-',v:'...-',w:'.--',x:'-..-',y:'-.--',z:'--..',0:'-----',1:'.----',2:'..---',3:'...--',4:'....-',5:'.....',6:'-....',7:'--...',8:'---..',9:'----.','.':'.-.-.-',',':'--..--','?':'..--..',"'":'.----.','!':'-.-.--'}

export const toMorse = (text) =>
  text.toLowerCase().split(/\s+/)
    .map((word) => [...word].map((c) => MORSE[c]).filter(Boolean).join(' '))
    .filter(Boolean).join(' / ')

// Grade 1 (uncontracted) English Braille
const BRAILLE = {a:'⠁',b:'⠃',c:'⠉',d:'⠙',e:'⠑',f:'⠋',g:'⠛',h:'⠓',i:'⠊',j:'⠚',k:'⠅',l:'⠇',m:'⠍',n:'⠝',o:'⠕',p:'⠏',q:'⠟',r:'⠗',s:'⠎',t:'⠞',u:'⠥',v:'⠧',w:'⠺',x:'⠭',y:'⠽',z:'⠵','.':'⠲',',':'⠂','?':'⠦','!':'⠖',"'":'⠄','-':'⠤',' ':'⠀'}

export function toBraille(text) {
  let out = ''
  let number = false
  for (const c of text) {
    if (/\d/.test(c)) {
      out += (number ? '' : '⠼') + BRAILLE['jabcdefghi'[+c]]
      number = true
      continue
    }
    if (number && /[a-j]/i.test(c)) out += '⠰'
    number = false
    if (/[A-Z]/.test(c)) out += '⠠'
    out += BRAILLE[c.toLowerCase()] ?? ''
  }
  return out
}

const reverse = (map) => Object.fromEntries(Object.entries(map).map(([k, v]) => [v, k]))
const FROM_MORSE = reverse(MORSE)
const FROM_BRAILLE = reverse(BRAILLE)

// Phone keyboards turn typed dots and dashes into "…" and "—"
const tidyMorse = (s) => s.replace(/…/g, '...').replace(/—/g, '--').replace(/[–−_]/g, '-').replace(/[·•]/g, '.')

export const isMorse = (s) => /^[.\-/\s]+$/.test(tidyMorse(s)) && /[.-]/.test(tidyMorse(s))
export const isBraille = (s) => /[\u2801-\u28ff]/.test(s)

export const fromMorse = (code) =>
  tidyMorse(code).trim().split(/\s*\/\s*/)
    .map((word) => word.split(/\s+/).map((c) => FROM_MORSE[c] ?? '').join(''))
    .filter(Boolean).join(' ')

export function fromBraille(cells) {
  let out = ''
  let number = false
  let capital = false
  for (const c of cells) {
    if (c === '⠼') number = true
    else if (c === '⠠') capital = true
    else if (c === '⠰') number = false
    else {
      let char = c === '⠀' ? ' ' : (FROM_BRAILLE[c] ?? (/\s/.test(c) ? c : ''))
      const digit = 'jabcdefghi'.indexOf(char)
      if (number && char && digit >= 0) char = String(digit)
      else number = false
      out += capital ? char.toUpperCase() : char
      capital = false
    }
  }
  return out.trim()
}

/** Turns typed or pasted Morse or Braille back into English. Other text is returned unchanged. */
export function readInput(value) {
  if (isBraille(value)) return { format: 'Braille', text: fromBraille(value) }
  if (isMorse(value)) {
    const text = fromMorse(value)
    return { format: 'Morse', text: text.charAt(0).toUpperCase() + text.slice(1) }
  }
  return { format: null, text: value.trim() }
}
