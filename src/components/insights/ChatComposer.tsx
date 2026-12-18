import { CHAT_CREDIT_COST } from '@/lib/chatFailure'
import { memo } from 'react'
import { Send, Square } from '@/components/ui/glyphs'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { CHAT_MESSAGE_MAX_CHARS } from '@/lib/chatWindow'

export const ChatComposer = memo(function ChatComposer({
  input,
  setInput,
  sendPrompt,
  onStop,
  isChatLoading,
  cooldownSeconds,
  creditsRemaining,
  floating = false,
}: {
  input: string
  setInput: (value: string) => void
  sendPrompt: (prompt: string) => void
  onStop: () => void
  isChatLoading: boolean
  cooldownSeconds: number
  creditsRemaining: number | null
  floating?: boolean
}) {
  const isCoolingDown = cooldownSeconds > 0

  return (
    <div
      className={cn(
        'mx-auto w-full max-w-215',
        floating && 'absolute bottom-5 left-1/2 z-20 w-[calc(100%-2rem)] -translate-x-1/2'
      )}
    >
      <form
        className={cn(
          'rounded-2xl border border-border bg-surface-2/95 backdrop-blur',
          // The textarea clears its own outline, so focus has to be visible on
          // the shell that surrounds it or a keyboard user cannot see where
          // they are in the composer.
          'p-3 transition-all focus-within:border-guava-green focus-within:ring-2 focus-within:ring-guava-green/40',
          floating ? 'min-h-28' : 'min-h-37.5'
        )}
        onSubmit={(event) => {
          event.preventDefault()
          sendPrompt(input)
        }}
      >
        <textarea
          value={input} maxLength={CHAT_MESSAGE_MAX_CHARS}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault()
              sendPrompt(input)
            }
          }}
          rows={floating ? 2 : 3}
          aria-label="Ask a question about your cafe data"
          placeholder={floating ? 'Write a message...' : 'How can I help with your cafe today?'}
          className={cn(
            'w-full resize-none border-0 bg-transparent px-2 py-2 text-text placeholder:text-muted',
            'focus-visible:outline-none',
            floating ? 'min-h-12 text-sm' : 'min-h-20 text-base'
          )}
        />
        <div className="flex flex-wrap items-center justify-between gap-2 px-1 pt-1">
          <span className="text-xs text-muted">
            {CHAT_CREDIT_COST} credits per AI answer
            {creditsRemaining != null ? ` · ${creditsRemaining} remaining` : ''}
          </span>
          {isChatLoading ? (
            <Button type="button" variant="secondary" size="sm" onClick={onStop} aria-label="Stop generating">
              <Square className="h-3.5 w-3.5" />
              Stop
            </Button>
          ) : (
            <Button
              type="submit"
              size="icon"
              disabled={!input.trim() || isCoolingDown}
              aria-label={
                isCoolingDown
                  ? `Rate limited, you can send again in ${cooldownSeconds} seconds`
                  : 'Send message'
              }
            >
              <Send className="w-4 h-4" />
            </Button>
          )}
        </div>
      </form>
      {floating && (
        <p className="mt-2 text-center text-xs text-muted">
          AI can make mistakes. Check important decisions against your source data.
        </p>
      )}
    </div>
  )
})

// The panel's notices are mostly routine (renamed, deleted, could not load); the device-only cap warning is not, so it
// takes the warning tone the price-mismatch pill already uses (menuItemDisplay.tsx), not the brand green of success.
