// A small TS/TSX scanner for the UI gate (plain node, no dependencies).
// It does not build a full syntax tree. It finds two things:
//   strings:  every string literal and template part, with its position and whether it sits in a
//             class context (a className attribute or a cn/clsx/cva/cx/twMerge call);
//   elements: every JSX element, with its attributes, children and parent element.
// It knows enough of the language to stay in step: comments, regex literals, template literals,
// JSX text (where quotes are plain characters) and TS generics such as useState<string>().

const KEYWORDS_BEFORE_EXPR = new Set([
  'return', 'typeof', 'case', 'do', 'else', 'in', 'of', 'new', 'delete', 'void', 'throw', 'yield',
  'await', 'instanceof',
])
const CLASS_CALLS = new Set(['cn', 'clsx', 'cva', 'cx', 'twMerge', 'classNames'])
const OPENERS = { '(': ')', '[': ']', '{': '}' }
const IDENT = /[A-Za-z_$][\w$]*/y
const NUMBER = /[0-9][\w.]*/y
const TAG = /[A-Za-z_$][\w$.:-]*/y
const ATTR = /[A-Za-z_$][\w$:.-]*/y
const ESCAPES = { n: ' ', t: ' ', r: ' ' }

export function scan(src, { jsx = true } = {}) {
  const n = src.length
  const lineStarts = [0]
  for (let k = 0; k < n; k++) if (src.charCodeAt(k) === 10) lineStarts.push(k + 1)
  const lineOf = (pos) => {
    let [lo, hi] = [0, lineStarts.length - 1]
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      ;[lo, hi] = lineStarts[mid] <= pos ? [mid, hi] : [lo, mid - 1]
    }
    return lo + 1
  }

  const strings = []
  const elements = []
  let i = 0

  const isSpace = (c) => c === ' ' || c === '\t' || c === '\n' || c === '\r'
  const sticky = (re) => {
    re.lastIndex = i
    const m = re.exec(src)
    return m ? m[0] : null
  }
  function skipComment() {
    if (src[i] === '/' && src[i + 1] === '/') {
      while (i < n && src[i] !== '\n') i++
      return true
    }
    if (src[i] === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2)
      i = end < 0 ? n : end + 2
      return true
    }
    return false
  }
  function skipSpaceAndComments() {
    while (i < n) {
      if (isSpace(src[i])) i++
      else if (!skipComment()) return
    }
  }

  function readQuoted(quote, cls) {
    const pos = i + 1
    let text = ''
    i++
    while (i < n && src[i] !== quote && src[i] !== '\n') {
      if (src[i] === '\\') {
        text += ESCAPES[src[i + 1]] ?? src[i + 1] ?? ''
        i += 2
      } else text += src[i++]
    }
    i++
    strings.push({ text, pos, line: lineOf(pos), cls })
  }

  function readTemplate(cls, parent) {
    i++
    let text = ''
    let pos = i
    while (i < n && src[i] !== '`') {
      if (src[i] === '\\') {
        text += ' '
        i += 2
      } else if (src[i] === '$' && src[i + 1] === '{') {
        strings.push({ text, pos, line: lineOf(pos), cls })
        i += 2
        parseCode('}', cls, parent)
        i++
        text = ''
        pos = i
      } else text += src[i++]
    }
    strings.push({ text, pos, line: lineOf(pos), cls })
    i++
  }

  function readRegex() {
    i++
    let inClass = false
    while (i < n && src[i] !== '\n') {
      const c = src[i]
      if (c === '\\') {
        i += 2
        continue
      }
      i++
      if (inClass) inClass = c !== ']'
      else if (c === '[') inClass = true
      else if (c === '/') break
    }
    while (i < n && /[a-z]/i.test(src[i])) i++
  }

  // Reads code until an unmatched `end` (left unconsumed) or the end of the file.
  function parseCode(end, cls, parent) {
    const out = { elements: [], hadString: false }
    const stack = []
    let prev = null
    let classCall = false
    while (i < n) {
      const c = src[i]
      if (isSpace(c)) {
        i++
        continue
      }
      if (skipComment()) continue
      if (stack.length === 0 && c === end) return out
      const inClass = cls || stack.some((frame) => frame.cls)
      if (c === "'" || c === '"' || c === '`') {
        if (c === '`') readTemplate(inClass, parent)
        else readQuoted(c, inClass)
        out.hadString = true
        prev = 'value'
        classCall = false
        continue
      }
      const word = sticky(IDENT) ?? sticky(NUMBER)
      if (word) {
        i += word.length
        prev = KEYWORDS_BEFORE_EXPR.has(word) ? 'op' : 'value'
        classCall = CLASS_CALLS.has(word)
        continue
      }
      if (OPENERS[c]) {
        stack.push({ cls: c === '(' && classCall })
        i++
        prev = 'op'
        classCall = false
        continue
      }
      if (c === ')' || c === ']' || c === '}') {
        if (stack.length === 0) return out
        stack.pop()
        i++
        prev = 'value'
        continue
      }
      classCall = false
      if (c === '/') {
        if (prev === 'value') i++
        else readRegex()
        prev = prev === 'value' ? 'op' : 'value'
        continue
      }
      if (c === '<' && jsx && prev !== 'value') {
        const el = parseElement(parent)
        if (el) {
          out.elements.push(el)
          prev = 'value'
          continue
        }
      }
      i++
      prev = 'op'
    }
    return out
  }

  function parseElement(parent) {
    const start = i
    let tag = ''
    if (src[i + 1] !== '>') {
      i++
      tag = sticky(TAG)
      if (!tag) {
        i = start
        return null
      }
      let k = i + tag.length
      while (isSpace(src[k])) k++
      const next = src[k]
      if (next === ',' || src.startsWith('extends ', k) || !(next === '>' || next === '/' || next === '{' || /[A-Za-z_$]/.test(next))) {
        i = start
        return null
      }
      i += tag.length
    } else i++
    const el = { type: 'el', tag, attrs: new Map(), spread: false, children: [], parent, line: lineOf(start), selfClosing: false }
    elements.push(el)
    if (tag) parseAttributes(el)
    else i++
    if (!el.selfClosing) parseChildren(el)
    return el
  }

  function parseAttributes(el) {
    while (i < n) {
      skipSpaceAndComments()
      const c = src[i]
      if (c === '/' && src[i + 1] === '>') {
        i += 2
        el.selfClosing = true
        return
      }
      if (c === '>') {
        i++
        return
      }
      if (c === '{') {
        i++
        skipSpaceAndComments()
        if (src.startsWith('...', i)) el.spread = true
        parseCode('}', false, el)
        i++
        continue
      }
      const name = sticky(ATTR)
      if (!name) {
        i++
        continue
      }
      i += name.length
      skipSpaceAndComments()
      if (src[i] !== '=') {
        el.attrs.set(name, { kind: 'bool', text: '' })
        continue
      }
      i++
      skipSpaceAndComments()
      const cls = name === 'className' || name === 'class'
      if (src[i] === '"' || src[i] === "'") {
        const pos = i + 1
        const close = src.indexOf(src[i], pos)
        const text = src.slice(pos, close < 0 ? n : close)
        strings.push({ text, pos, line: lineOf(pos), cls })
        el.attrs.set(name, { kind: 'string', text })
        i = close < 0 ? n : close + 1
      } else if (src[i] === '{') {
        const from = ++i
        const inner = parseCode('}', cls, el)
        el.attrs.set(name, { kind: 'expr', text: src.slice(from, i).trim(), elements: inner.elements })
        i++
      } else if (src[i] === '<') {
        const sub = parseElement(el)
        el.attrs.set(name, { kind: 'expr', text: '', elements: sub ? [sub] : [] })
        if (!sub) i++
      }
    }
  }

  function parseChildren(el) {
    while (i < n) {
      if (src[i] === '<' && src[i + 1] === '/') {
        const close = src.indexOf('>', i)
        i = close < 0 ? n : close + 1
        return
      }
      if (src[i] === '<') {
        const child = parseElement(el)
        if (child) el.children.push(child)
        else i++
        continue
      }
      if (src[i] === '{') {
        const from = ++i
        const inner = parseCode('}', false, el)
        const text = src.slice(from, i).trim()
        i++
        if (text && !/^\/\*[\s\S]*\*\/$/.test(text)) {
          el.children.push({ type: 'expr', text, elements: inner.elements, hadString: inner.hadString })
        }
        continue
      }
      const from = i
      while (i < n && src[i] !== '<' && src[i] !== '{') i++
      const text = src.slice(from, i)
      if (text.trim()) el.children.push({ type: 'text', text })
    }
  }

  // A stray closer stops parseCode; step over it and carry on so one oddity cannot end the scan.
  while (i < n) {
    parseCode(null, false, null)
    i++
  }
  return { strings, elements, lineOf }
}
