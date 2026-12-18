import { chatFailureCopy, type ChatFailure } from '@/lib/chatFailure'
import { useCallback, memo } from 'react'
import { Sparkles, AlertTriangle } from '@/components/ui/glyphs'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { type ChatMessage } from '@/components/insights/chatModel'
import { MarkdownLite } from '@/components/insights/MarkdownLite'

function ThinkingIndicator({ slow }: { slow?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 text-sm text-muted">
      <Sparkles className="h-4 w-4 animate-pulse text-guava-green" />
      <span>Reading your cafe data...{slow && <span className="mt-1 block text-xs">Still working. Answers that read a lot of history can take up to a minute; you can stop at any time.</span>}</span>
    </div>
  )
}

function ChatFailureNotice({ failure, onRetry }: { failure: ChatFailure; onRetry: () => void }) {
  const copy = chatFailureCopy(failure)

  // A stopped answer is a choice the user made, not an error to alarm them with.
  if (failure.kind === 'cancelled') {
    return <div role="status" className="mt-3 space-y-2 text-xs text-text">
      <p>{copy.detail}</p>
      {copy.action?.kind === 'retry' && (
        <Button type="button" variant="secondary" size="sm" onClick={onRetry}>{copy.action.label}</Button>
      )}
    </div>
  }

  return (
    <div className="mt-4 max-w-2xl rounded-lg border border-danger/30 bg-danger/10 px-3.5 py-3 text-sm text-danger">
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <div className="min-w-0 space-y-1">
          <p className="font-semibold">{copy.title}</p>
          <p className={cn("leading-relaxed", failure.charged && "text-text")}>{copy.detail}</p>
          {copy.action?.kind === 'link' && (
            <div className="pt-2">
              <Button asChild variant="secondary" size="sm">
                <Link to={copy.action.to}>{copy.action.label}</Link>
              </Button>
            </div>
          )}
          {copy.action?.kind === 'retry' && (
            <div className="pt-2">
              <Button type="button" variant="secondary" size="sm" onClick={onRetry}>
                {copy.action.label}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export const MessageRow = memo(function MessageRow({
  message,
  onMessageRef,
  onRetry,
}: {
  message: ChatMessage
  onMessageRef: (messageId: string, node: HTMLDivElement | null) => void
  onRetry: (assistantId: string) => void
}) {
  const messageId = message.id
  const setNode = useCallback(
    (node: HTMLDivElement | null) => onMessageRef(messageId, node),
    [messageId, onMessageRef]
  )
  const retry = useCallback(() => onRetry(messageId), [messageId, onRetry])

  if (message.role === 'assistant') {
    // Emptiness is not the same as thinking. A done event with no delta left the
    // old falsy check showing "Thinking..." forever, with no cursor and nothing
    // else coming, while the server had already saved a different string.
    const isThinking = Boolean(message.pending) && !message.content
    return (
      <div ref={setNode} data-message-role="assistant" className="py-5 sm:py-6">
        <div className="max-w-3xl">
          {isThinking ? (
            <ThinkingIndicator slow={message.slow} />
          ) : (
            message.content && <MarkdownLite text={message.content} streaming={message.pending} />
          )}
          {message.failure && <ChatFailureNotice failure={message.failure} onRetry={retry} />}
        </div>
      </div>
    )
  }

  return (
    <div ref={setNode} data-message-role="user" className="flex justify-end py-4">
      <div className="max-w-[88%] rounded-2xl rounded-tr-md bg-guava-green-strong px-4 py-3 text-white sm:max-w-[72%]">
        <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.content}</p>
      </div>
    </div>
  )
})
