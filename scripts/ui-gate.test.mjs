// Tests for the static UI gate. Run with: node --test scripts/ui-gate.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { analyseSource } from './ui-gate.mjs'

const rules = (src, file = 'src/x.tsx') => analyseSource(src, file).map((f) => `${f.rule}@${f.line}`)
const only = (src, rule, file) => analyseSource(src, file ?? 'src/x.tsx').filter((f) => f.rule === rule)

test('flags raw palette classes, with variants and opacity', () => {
  const src = `export const A = () => <div className="p-2 bg-blue-500 hover:text-red-400/80 border-zinc-800">hi</div>\n`
  assert.deepEqual(only(src, 'palette').map((f) => f.detail), ['bg-blue-500', 'hover:text-red-400/80', 'border-zinc-800'])
})

test('palette classes inside cn() and cva() strings and plain objects count too', () => {
  const src = [
    "const tone = { bad: 'bg-red-900/30 text-text' }",
    "const v = cva('rounded', { variants: { a: 'ring-amber-500' } })",
  ].join('\n')
  assert.deepEqual(only(src, 'palette', 'src/x.ts').map((f) => `${f.detail}@${f.line}`), ['bg-red-900/30@1', 'ring-amber-500@2'])
})

test('token colours and prose are not palette findings', () => {
  const src = `const s = 'The red-500 kitchen'; export const A = () => <p className="text-guava-red bg-surface-2">Red 500 sold</p>\n`
  assert.equal(only(src, 'palette').length, 0)
})

test('flags arbitrary colour values and raw colour strings', () => {
  const src = [
    'export const A = () => (',
    '  <div className="bg-[#111111] hover:border-[rgb(1,2,3)] w-[120px]">',
    '    <Line stroke="#E54545" />',
    "    <span style={{ boxShadow: '0 1px 2px rgba(0,0,0,0.2)' }}>x</span>",
    '  </div>',
    ')',
  ].join('\n')
  assert.deepEqual(rules(src).filter((r) => !r.startsWith('resting')), [
    'arbitrary-colour@2',
    'arbitrary-colour@2',
    'raw-colour@3',
    'raw-colour@4',
  ])
})

test('an order number is not a raw colour', () => {
  assert.equal(only(`const t = 'Order #123'\n`, 'raw-colour', 'src/x.ts').length, 0)
})

test('flags white and black tints', () => {
  const src = `export const A = () => <div className="hover:bg-white/5 text-white bg-black/40">x</div>\n`
  assert.deepEqual(only(src, 'tint').map((f) => f.detail), ['hover:bg-white/5', 'bg-black/40'])
})

test('flags resting shadows but not hover or focus shadows', () => {
  const src = `export const A = () => <div className={cn('shadow-sm', 'hover:shadow-lg focus-visible:shadow', 'md:shadow-md shadow-none shadow-black/20')}>x</div>\n`
  assert.deepEqual(only(src, 'resting-shadow').map((f) => f.detail), ['shadow-sm', 'md:shadow-md'])
})

test('a bare shadow word counts in a class list, not in prose', () => {
  const src = [
    "const a = 'rounded-lg shadow p-4'",
    "const b = 'the shadow forecast is ready'",
  ].join('\n')
  assert.deepEqual(only(src, 'resting-shadow', 'src/x.ts').map((f) => f.line), [1])
})

test('flags icon-only buttons with no name', () => {
  const src = [
    "import { X, Trash2 as Bin } from 'lucide-react'",
    'export const A = () => (',
    '  <div>',
    '    <Button size="icon" onClick={close}><X className="h-4 w-4" /></Button>',
    '    <button type="button">',
    '      <Bin />',
    '    </button>',
    '    <Button size="icon" aria-label="Close"><X /></Button>',
    '    <Button><X /><span className="sr-only">Close</span></Button>',
    '    <Button>Save</Button>',
    "    <Button>{saving ? <Spinner /> : 'Save'}</Button>",
    '    <Button>{open ? <X /> : <Bin />}</Button>',
    '    <Button>{label}</Button>',
    '    <Button {...props}><X /></Button>',
    '    <Button><CafeName /></Button>',
    '  </div>',
    ')',
  ].join('\n')
  assert.deepEqual(only(src, 'icon-button-name').map((f) => f.line), [4, 5, 12])
})

test('aria-hidden text does not name a button', () => {
  const src = `export const A = () => <button><span aria-hidden="true">×</span></button>\n`
  assert.equal(only(src, 'icon-button-name').length, 1)
})

test('flags inputs with no label', () => {
  const src = [
    'export const A = () => (',
    '  <form>',
    '    <Label htmlFor="email">Email</Label>',
    '    <Input id="email" />',
    '    <Input placeholder="Search" />',
    '    <input type="hidden" name="x" />',
    '    <label>Name <input name="n" /></label>',
    '    <textarea aria-label="Notes" />',
    '    <Label htmlFor={fieldId}>Date</Label>',
    '    <Input id={fieldId} type="date" />',
    '    <select value={v}><option>A</option></select>',
    '    <Input {...register} />',
    '    <input ref={fileRef} type="file" className="hidden" />',
    '    <input type="file" hidden />',
    '    <input type="file" className="sr-only" />',
    '  </form>',
    ')',
  ].join('\n')
  assert.deepEqual(only(src, 'input-label').map((f) => f.line), [5, 11, 15])
})

test('JSX text with apostrophes and comments inside attribute lists do not derail the scanner', () => {
  const src = [
    'export const A = () => (',
    "  <p>Don't worry, it's fine</p>",
    '  // not jsx',
    ')',
    'export const B = () => (',
    '  <Button',
    '    size="icon"',
    '    // was unnamed',
    '    aria-label="Delete"',
    '  >',
    '    <Trash2 />',
    '  </Button>',
    ')',
    "const c = 'bg-blue-500'",
  ].join('\n')
  assert.deepEqual(rules(src), ['palette@14'])
})

test('generics and comparisons are not read as JSX', () => {
  const src = [
    'const [a, setA] = useState<string>("")',
    'const f = <T,>(x: T) => x',
    'if (a < b && c > d) go()',
    'const r = /<div className="bg-red-500">/g',
    "const z = 'text-blue-600'",
  ].join('\n')
  assert.deepEqual(rules(src), ['palette@5'])
})

test('template literal classes report the right line', () => {
  const src = ['const c = `p-2', '  ${on ? `bg-red-500` : ""}', '  shadow-lg`'].join('\n')
  assert.deepEqual(rules(src, 'src/x.ts'), ['palette@2', 'resting-shadow@3'])
})

test('flags files over 300 lines, CSS included', () => {
  const long = Array.from({ length: 301 }, (_, k) => `const a${k} = ${k}`).join('\n') + '\n'
  assert.deepEqual(rules(long, 'src/x.ts'), ['file-length@301'])
  assert.deepEqual(rules('.a { color: red }\n'.repeat(300), 'src/x.css'), [])
  assert.deepEqual(rules('.a { color: red }\n'.repeat(301), 'src/x.css'), ['file-length@301'])
})

test('an ignore comment with a reason silences one rule on its line and the next', () => {
  const src = [
    '// ui-gate-ignore resting-shadow -- dropdown is an overlay, elevated only while open',
    "const menu = 'shadow-lg bg-red-500'",
    "const other = 'shadow-lg'",
    '// ui-gate-ignore palette',
    "const nope = 'bg-red-500'",
  ].join('\n')
  assert.deepEqual(rules(src, 'src/x.ts'), ['palette@2', 'resting-shadow@3', 'palette@5'])
})

test('a file-wide ignore needs a reason too', () => {
  const src = ['/* ui-gate-ignore-file raw-colour -- chart token source */', "export const red = '#E54545'"].join('\n')
  assert.equal(rules(src, 'src/x.ts').length, 0)
})
