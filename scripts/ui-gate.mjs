#!/usr/bin/env node
// Static UI gate: the machine-checkable rules of the UI overhaul, per file under src/.
//
//   node scripts/ui-gate.mjs                       whole tree, every finding
//   node scripts/ui-gate.mjs --only a.tsx src/pages  just these files or folders
//   node scripts/ui-gate.mjs --summary              counts per file and per rule
//
// Rules: palette (bg-blue-500 and every other colour utility with a palette shade), arbitrary-colour
// (bg-[#111] and friends), tint (white or black with an opacity, such as hover:bg-white/5), raw-colour
// (a colour literal in code, such as stroke="#E54545"), resting-shadow (a shadow with no hover or
// focus state), icon-button-name (a button with no text, aria-label, aria-labelledby or sr-only
// text), input-label (an input, textarea or select with no label, aria-label or aria-labelledby),
// file-length (over 300 lines). Test files and .d.ts files are not checked.
//
// A finding the brief allows is silenced with a comment that gives a reason, on the line itself or
// the line before:  // ui-gate-ignore resting-shadow -- menu is an overlay, elevated only when open
// or for the whole file:  /* ui-gate-ignore-file raw-colour -- chart token source */
// Horizontal scroll at the four widths needs a browser, so it stays with the capture run.
// Exit codes: 0 clean, 1 findings, 2 usage error.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { dirname, extname, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { scan } from './ui-gate-scan.mjs'

const MAX_LINES = 300
const COLOUR_UTILITY = '(?:bg|text|border(?:-[xytrblse])?|ring(?:-offset)?|outline|divide|fill|stroke|from|via|to|accent|caret|decoration|placeholder|shadow|inset-shadow|inset-ring)'
const PALETTE_NAMES = 'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|mauve|olive|mist|taupe'
const PALETTE = new RegExp(`^${COLOUR_UTILITY}-(?:${PALETTE_NAMES})-(?:50|[1-9]00|950)(?:/\\S+)?$`)
const TINT = new RegExp(`^${COLOUR_UTILITY}-(?:white|black)/\\S+$`)
const ARBITRARY_COLOUR = /\[[^\]]*(?:#[0-9a-fA-F]{3,8}\b|(?:rgba?|hsla?|oklch|oklab|lab|lch)\(|color:)/
const SHADOW = /^(?:drop-shadow|inset-shadow|shadow)(?:-(?:2xs|xs|sm|md|lg|xl|2xl|inner|\[.+\]))?$/
const INTERACTIVE = /^(?:hover|focus|focus-visible|focus-within|active|group-hover|group-focus|group-focus-visible|group-focus-within|peer-hover|peer-focus|peer-focus-visible|open|aria-expanded|data-\[state=open\])$/
const WHOLE_COLOUR = /^\s*(?:#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|(?:rgba?|hsla?|oklch|oklab)\([^)]*\))\s*$/
const COLOUR_IN_CSS = /(?:^|[^\w-])(?:rgba?|hsla?|oklch|oklab)\(|(?:gradient\(|\bsolid\s|\d(?:px|rem|em)\s)[^]*#[0-9a-fA-F]{3,8}\b/
const CLASSY_WORD = /^[!-]?[a-z0-9]+(?:[-:/][\w\-[\].%/&=:#()]+)+$/
const BUTTON_TAGS = new Set(['button', 'Button'])
const INPUT_TAGS = new Set(['input', 'Input', 'textarea', 'Textarea', 'select'])
const UNNAMED_INPUT_TYPES = new Set(['hidden', 'submit', 'button', 'reset', 'image'])
const CODE_EXT = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs'])
const SKIP = /(?:\.(?:test|spec)\.[cm]?[jt]sx?$|\.d\.ts$|(?:^|\/)(?:__tests__|__mocks__|test)\/)/

// Splits hover:md:bg-x into variants and base, ignoring colons inside [] and ().
function splitVariants(token) {
  const parts = []
  let depth = 0
  let from = 0
  for (let k = 0; k < token.length; k++) {
    const c = token[k]
    if (c === '[' || c === '(') depth++
    else if (c === ']' || c === ')') depth--
    else if (c === ':' && depth === 0) {
      parts.push(token.slice(from, k))
      from = k + 1
    }
  }
  const base = token.slice(from).replace(/^!|!$/g, '').replace(/^-/, '')
  return { variants: parts, base }
}

const looksLikeClassList = (text) => !/[A-Z.,!?;]/.test(text.replace(/\[[^\]]*\]/g, '')) &&
  text.trim().split(/\s+/).some((word) => CLASSY_WORD.test(word))

function checkStrings(strings, add) {
  for (const s of strings) {
    const classy = s.cls || looksLikeClassList(s.text)
    for (const m of s.text.matchAll(/\S+/g)) {
      const token = m[0]
      const line = s.line + (s.text.slice(0, m.index).match(/\n/g)?.length ?? 0)
      const { variants, base } = splitVariants(token)
      if (PALETTE.test(base)) add('palette', line, token)
      else if (TINT.test(base)) add('tint', line, token)
      if (ARBITRARY_COLOUR.test(base)) add('arbitrary-colour', line, token)
      if (SHADOW.test(base) && (classy || base !== 'shadow') && !variants.some((v) => INTERACTIVE.test(v))) {
        add('resting-shadow', line, token)
      }
    }
    const outsideBrackets = s.text.replace(/\[[^\]]*\]/g, '')
    if (WHOLE_COLOUR.test(s.text) || COLOUR_IN_CSS.test(outsideBrackets)) add('raw-colour', s.line, s.text.trim().slice(0, 60))
  }
}

function iconNames(src) {
  const names = new Set()
  const namespaces = []
  for (const m of src.matchAll(/import\s+(?:type\s+)?\{([^}]*)\}\s*from\s*['"]lucide-react['"]/g)) {
    for (const part of m[1].split(',')) {
      const name = part.trim().split(/\s+as\s+/).pop()
      if (name) names.add(name)
    }
  }
  for (const m of src.matchAll(/import\s+\*\s+as\s+(\w+)\s+from\s*['"]lucide-react['"]/g)) namespaces.push(`${m[1]}.`)
  return (tag) => tag === 'svg' || names.has(tag) || /Icon$/.test(tag) || namespaces.some((ns) => tag.startsWith(ns))
}

const hasValue = (attr) => attr && attr.kind !== 'bool' && attr.text.trim() !== ''
const isHidden = (el) => {
  const attr = el.attrs.get('aria-hidden')
  return attr && (attr.kind === 'bool' || /^(?:true|\{?true\}?)$/.test(attr.text))
}

// True when the nodes may render text that names their parent.
function mayRenderText(nodes, isIcon) {
  for (const node of nodes) {
    if (node.type === 'text') return true
    if (node.type === 'expr') {
      if (node.elements.length === 0 || node.hadString) return true
      if (mayRenderText(node.elements, isIcon)) return true
      continue
    }
    if (isHidden(node) || isIcon(node.tag)) continue
    if (node.tag === 'img') {
      if (hasValue(node.attrs.get('alt'))) return true
      continue
    }
    if (hasValue(node.attrs.get('aria-label'))) return true
    if (/^[A-Z]/.test(node.tag) && node.children.length === 0) return true
    if (mayRenderText(node.children, isIcon)) return true
  }
  return false
}

function checkElements(elements, isIcon, add) {
  const labelTargets = new Set()
  for (const el of elements) {
    const target = el.attrs.get('htmlFor') ?? el.attrs.get('for')
    if (hasValue(target)) labelTargets.add(`${target.kind}:${target.text.trim()}`)
  }
  const named = (el) => hasValue(el.attrs.get('aria-label')) || hasValue(el.attrs.get('aria-labelledby'))
  for (const el of elements) {
    if (el.spread || named(el)) continue
    if (BUTTON_TAGS.has(el.tag)) {
      if (!mayRenderText(el.children, isIcon)) add('icon-button-name', el.line, `<${el.tag}> has no text or aria-label`)
    } else if (INPUT_TAGS.has(el.tag)) {
      const type = el.attrs.get('type')
      if (type?.kind === 'string' && UNNAMED_INPUT_TYPES.has(type.text)) continue
      // display:none takes it out of the accessibility tree (a file input opened by a button).
      const cls = el.attrs.get('className')
      if (el.attrs.has('hidden') || (cls?.kind === 'string' && /(?:^|\s)hidden(?:\s|$)/.test(cls.text))) continue
      const id = el.attrs.get('id')
      if (hasValue(id) && labelTargets.has(`${id.kind}:${id.text.trim()}`)) continue
      let up = el.parent
      while (up && up.tag !== 'label' && up.tag !== 'Label') up = up.parent
      if (!up) add('input-label', el.line, `<${el.tag}> has no label or aria-label`)
    }
  }
}

function ignoresFor(src) {
  const byLine = new Map()
  const file = new Set()
  src.split('\n').forEach((text, k) => {
    for (const m of text.matchAll(/ui-gate-ignore(-file)?\s+([\w,-]+)\s+--\s+\S/g)) {
      for (const rule of m[2].split(',')) {
        if (m[1]) file.add(rule)
        else for (const line of [k + 1, k + 2]) byLine.set(line, (byLine.get(line) ?? new Set()).add(rule))
      }
    }
  })
  return (rule, line) => file.has(rule) || byLine.get(line)?.has(rule) === true
}

export function analyseSource(src, file) {
  const findings = []
  const ignored = ignoresFor(src)
  const add = (rule, line, detail) => {
    if (!ignored(rule, line)) findings.push({ file, rule, line, detail })
  }
  const ext = extname(file)
  if (CODE_EXT.has(ext)) {
    const { strings, elements } = scan(src, { jsx: ext === '.tsx' || ext === '.jsx' })
    checkStrings(strings, add)
    checkElements(elements, iconNames(src), add)
  }
  const lines = src.endsWith('\n') ? src.split('\n').length - 1 : src.split('\n').length
  if (lines > MAX_LINES) add('file-length', MAX_LINES + 1, `${lines} lines`)
  return findings.sort((a, b) => a.line - b.line)
}

function collect(path, out) {
  const stat = statSync(path)
  if (stat.isDirectory()) {
    for (const entry of readdirSync(path)) if (entry !== 'node_modules') collect(resolve(path, entry), out)
  } else if (CODE_EXT.has(extname(path)) || extname(path) === '.css') out.push(path)
  return out
}

function parseArgs(argv) {
  const opts = { only: [], summary: false }
  for (let k = 0; k < argv.length; k++) {
    if (argv[k] === '--summary') opts.summary = true
    else if (argv[k] === '--only') {
      while (argv[k + 1] && !argv[k + 1].startsWith('--')) opts.only.push(...argv[++k].split(',').filter(Boolean))
      if (opts.only.length === 0) throw new Error('--only needs at least one path')
    } else throw new Error(`unknown argument ${argv[k]}`)
  }
  return opts
}

export function run(argv, root = resolve(dirname(fileURLToPath(import.meta.url)), '..')) {
  let opts
  try {
    opts = parseArgs(argv)
    for (const p of opts.only) if (!existsSync(resolve(p))) throw new Error(`no such path: ${p}`)
  } catch (error) {
    console.error(`ui-gate: ${error.message}`)
    return 2
  }
  const starts = opts.only.length ? opts.only.map((p) => resolve(p)) : [resolve(root, 'src')]
  const files = [...new Set(starts.flatMap((p) => collect(p, [])))]
    .map((abs) => ({ abs, rel: relative(root, abs).split('\\').join('/') }))
    .filter((f) => !SKIP.test(f.rel))
    .sort((a, b) => a.rel.localeCompare(b.rel))
  const findings = files.flatMap((f) => analyseSource(readFileSync(f.abs, 'utf8'), f.rel))
  const perRule = new Map()
  const perFile = new Map()
  for (const f of findings) {
    perRule.set(f.rule, (perRule.get(f.rule) ?? 0) + 1)
    perFile.set(f.file, (perFile.get(f.file) ?? 0) + 1)
  }
  if (opts.summary) {
    for (const [file, count] of perFile) console.log(`${String(count).padStart(5)}  ${file}`)
  } else {
    let current = ''
    for (const f of findings) {
      if (f.file !== current) console.log(`\n${(current = f.file)}`)
      console.log(`  ${String(f.line).padStart(5)}  ${f.rule.padEnd(17)} ${f.detail}`)
    }
  }
  const rules = [...perRule].sort((a, b) => b[1] - a[1]).map(([rule, count]) => `${rule} ${count}`).join(', ')
  const verdict = findings.length ? 'RED' : 'GREEN'
  console.log(`\nui-gate ${verdict}: ${findings.length} findings in ${perFile.size} of ${files.length} files${rules ? ` (${rules})` : ''}`)
  return findings.length ? 1 : 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exitCode = run(process.argv.slice(2))
}
