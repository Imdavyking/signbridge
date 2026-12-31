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
