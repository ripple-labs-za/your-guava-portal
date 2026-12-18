import { useMemo, memo, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

function renderInlineMarkdown(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index} className="font-semibold text-text">{part.slice(2, -2)}</strong>
    }
    return part
  })
}

function isMarkdownTableSeparator(line: string) {
  return /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/.test(line.trim())
}

function renderMarkdownTableRow(line: string, index: number, isHeader: boolean) {
  // Drop only the empty strings the leading and trailing pipes produce. A
  // blanket filter(Boolean) also removed genuine blank cells, which shifted
  // every value after the gap one column left — a revenue figure landing under
  // "Quantity" with nothing to show it had moved.
  const cells = line.split('|').map((cell) => cell.trim())
  if (cells[0] === '') cells.shift()
  if (cells[cells.length - 1] === '') cells.pop()
  if (cells.length < 2) return null

  return (
    <div
      key={index}
      className={cn(
        'grid overflow-hidden border-x border-b border-border first:rounded-t-lg last:rounded-b-lg',
        isHeader && 'border-t bg-surface-2 text-text'
      )}
      style={{ gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))` }}
    >
      {cells.map((cell, cellIndex) => (
        <div
          key={`${index}-${cellIndex}`}
          className={cn(
            'px-3 py-2 text-xs border-r border-border last:border-r-0',
            isHeader ? 'font-semibold text-text' : 'text-text'
          )}
        >
          {renderInlineMarkdown(cell)}
        </div>
      ))}
    </div>
  )
}

// Memoised, and the line split memoised inside it: the typewriter re-renders
// Insights on every animation frame, and without this every completed answer in
// the transcript was re-split and re-regexed 60 times a second while a new
// answer streamed.
export const MarkdownLite = memo(function MarkdownLite({ text, streaming = false }: { text: string; streaming?: boolean }) {
  const lines = useMemo(() => text.split('\n'), [text])
  return (
    <div className="space-y-3 text-[15px] leading-7 text-text">
      {lines.map((rawLine, index) => {
        const line = rawLine.trim()
        const isFirstContent = lines.slice(0, index).every((previousLine) => !previousLine.trim())
        const headingMargin = isFirstContent ? '' : 'mt-4'
        if (!line) return <div key={index} className="h-1" />
        if (isMarkdownTableSeparator(line)) return null
        if (line.startsWith('|') && line.endsWith('|')) {
          return renderMarkdownTableRow(line, index, isMarkdownTableSeparator(lines[index + 1] || ''))
        }
        if (line.startsWith('### ')) {
          return (
            <h4 key={index} className={cn('text-text text-sm font-semibold', headingMargin)}>
              {renderInlineMarkdown(line.slice(4))}
            </h4>
          )
        }
        if (line.startsWith('## ')) {
          return (
            <h3 key={index} className={cn('text-text text-base font-semibold', headingMargin)}>
              {renderInlineMarkdown(line.slice(3))}
            </h3>
          )
        }
        if (line.startsWith('# ')) {
          return (
            <h2 key={index} className={cn('text-text text-lg font-semibold', headingMargin)}>
              {renderInlineMarkdown(line.slice(2))}
            </h2>
          )
        }
        if (/^[-*]\s+/.test(line)) {
          return (
            <div key={index} className="flex gap-2.5">
              <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-guava-red" />
              <p>{renderInlineMarkdown(line.replace(/^[-*]\s+/, ''))}</p>
            </div>
          )
        }
        if (/^\d+\.\s+/.test(line)) {
          const [num] = line.split('.')
          return (
            <div key={index} className="flex gap-2">
              <span className="text-muted tabular-nums">{num}.</span>
              <p>{renderInlineMarkdown(line.replace(/^\d+\.\s+/, ''))}</p>
            </div>
          )
        }
        return <p key={index}>{renderInlineMarkdown(line)}</p>
      })}
      {streaming && <span className="inline-block h-4 w-0.5 rounded bg-guava-green/80 animate-pulse align-middle ml-1" />}
    </div>
  )
})
