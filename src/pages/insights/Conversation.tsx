import { Sparkles, Database, MapPin, BarChart3 } from '@/components/ui/glyphs'
import { Link } from 'react-router'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { QUICK_PROMPTS } from '@/components/insights/chatModel'
import { Stat } from '@/components/insights/InsightCard'
import { MessageRow } from '@/components/insights/MessageRow'
import { ChatComposer } from '@/components/insights/ChatComposer'
import { NOTICE_TONE_CLASS } from '@/components/insights/ChatHistoryPanel'
import { type useAskGuava } from '@/pages/insights/useAskGuava'

export function Conversation({ model }: { model: ReturnType<typeof useAskGuava> }) {
  const {
    creditsRemaining, messages, input, setInput, isChatLoading, liveStatsFailed, messagesEndRef,
    chatScrollRef, hasConversation, saveLimitNotice, chatStatus, cooldownSeconds,
    setMessageNode, stopAnswer, retryFailedAnswer, submitPrompt, unavailable, shownContextStats,
  } = model
  return (
    <>
      <Card className="relative flex min-h-140 flex-col overflow-hidden xl:h-full xl:min-h-0">
        <details className="border-b border-border px-5 open:pb-4">
          <summary className="text-sm text-muted py-4 cursor-pointer">All locations · Data used for answers</summary>
          <div className="flex flex-wrap gap-3 pt-3" title={!shownContextStats && liveStatsFailed ? 'Counts unavailable' : undefined}>
            <Stat icon={Database} label="Transactions (all your locations)" value={shownContextStats?.transactionCount?.toLocaleString('en-ZA') ?? '—'} />
            <Stat icon={MapPin} label="Locations" value={shownContextStats?.locations?.toLocaleString('en-ZA') ?? '—'} />
            <Stat icon={BarChart3} label="Forecasts" value={shownContextStats?.forecasts?.toLocaleString('en-ZA') ?? '—'} />
          </div>
          {shownContextStats?.contextWindow && (
            <p className="pt-2 text-xs text-muted">
              Analysis window: {shownContextStats.contextWindow}
            </p>
          )}
        </details>

        <CardContent className="flex min-h-0 flex-1 flex-col p-0">
          {/* Lifecycle only. Announcing every typewriter frame would flood
              the buffer; announcing nothing left a blind user unable to
              tell whether their three credits had produced anything. */}
          <p role="status" aria-label="Chat status" aria-live="polite" aria-atomic="true" className="sr-only">
            {chatStatus}
          </p>
          {unavailable && !hasConversation ? (
            <div className="m-auto max-w-md px-5 py-8 text-center">
              <img className="mx-auto mb-6 w-40" src="/art/morning.webp" alt="" />
              <h2 className="text-xl font-semibold">Ask Guava is unavailable right now</h2>
              <p className="my-4 text-sm text-muted">You can still check sales, compare busy hours and plan tomorrow’s prep.</p>
              <div className="flex flex-wrap justify-center gap-3">
                <Button asChild><Link to="/performance">View performance</Link></Button>
                <Button asChild variant="outline"><Link to="/planning">Plan the week</Link></Button>
              </div>
              {input && <p className="mt-4 whitespace-pre-wrap break-words text-sm">{input}</p>}
            </div>
          ) : !hasConversation ? (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-6 py-10">
              <div className="mb-8 text-center">
                <div className="mb-4 flex items-center justify-center gap-3">
                  <Sparkles className="h-7 w-7 text-guava-red-text" />
                  <h2 className="text-2xl font-semibold text-text">Ask your business data</h2>
                </div>
                <p className="mx-auto max-w-xl text-sm leading-relaxed text-muted">
                  Ask about sales, busy hours or what to prepare.
                </p>
              </div>
              <ChatComposer
                input={input}
                setInput={setInput}
                sendPrompt={submitPrompt}
                onStop={stopAnswer}
                isChatLoading={isChatLoading}
                cooldownSeconds={cooldownSeconds}
                creditsRemaining={creditsRemaining}
              />
              <div className="mt-5 flex max-w-215 flex-wrap justify-center gap-2">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => setInput(prompt)}
                    className="text-xs text-muted hover:text-text border border-border hover:border-rule rounded-lg px-2.5 py-1.5 transition-colors"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {/* The composer floats over this scroll area, so long answers
                  used to be sliced off mid-table by its opaque edge. The
                  gradient lets content dissolve into the composer instead. */}
              <div
                aria-hidden
                className="pointer-events-none absolute bottom-0 left-0 right-0 z-10 h-40 bg-gradient-to-t from-canvas via-canvas/85 to-transparent"
              />
              {/* role="log" plus a tab stop: without them the transcript was
                  neither announced nor scrollable without a mouse. */}
              <div
                ref={chatScrollRef}
                role="log"
                aria-label="Conversation"
                tabIndex={0}
                className="min-h-0 flex-1 overflow-y-auto px-6 pb-64 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-guava-green/40"
              >
                {messages
                  .filter((message) => message.id !== 'welcome')
                  .map((message) => (
                    <MessageRow
                      key={message.id}
                      message={message}
                      onMessageRef={setMessageNode}
                      onRetry={retryFailedAnswer}
                    />
                  ))}
                <div className="pb-10 pt-4">
                  <div className="flex flex-wrap gap-2">
                    {!unavailable && QUICK_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => setInput(prompt)}
                        className="text-xs text-muted hover:text-text border border-border hover:border-rule rounded-lg px-2.5 py-1.5 transition-colors"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
                {saveLimitNotice && (
                  <p role="status" aria-label="Chat storage notice" className={`rounded-lg border px-3 py-2 text-sm ${NOTICE_TONE_CLASS.warning}`}>
                    {saveLimitNotice}
                  </p>
                )}
                <div ref={messagesEndRef} className="h-52" />
              </div>
              {unavailable ? (
                <div className="border-t border-border p-4 text-sm">
                  Ask Guava is unavailable. <Link className="text-guava-green" to="/performance">View performance</Link>
                </div>
              ) : (
              <ChatComposer
                input={input}
                setInput={setInput}
                sendPrompt={submitPrompt}
                onStop={stopAnswer}
                isChatLoading={isChatLoading}
                cooldownSeconds={cooldownSeconds}
                creditsRemaining={creditsRemaining}
                floating
              />
              )}
            </>
          )}
        </CardContent>
      </Card>
    </>
  )
}
