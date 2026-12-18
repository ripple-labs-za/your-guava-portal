import { ChatRequestError, chatRequestErrorFrom, chatFailureFromStreamEvent } from '@/lib/chatFailure'
import { useEffect } from 'react'
import { authenticatedFetch } from '@/lib/api'
import { publishGuavaCredits, type GuavaCreditSnapshot } from '@/lib/creditEvents'
import { type ChatContextStats, STREAM_IDLE_TIMEOUT_MS } from '@/components/insights/chatModel'
import { useInsightData } from '@/pages/insights/useInsightData'

export function useAnswerStream() {
  const state = useInsightData()
  const {
    setCreditsRemaining, setContextStats, setLiveStats, assistantTypingRef, messagesRef,
    activeStreamAbortRef, renameTarget, setRenameTarget, setRenameTitle, deleteTarget,
    setDeleteTarget, chatDialogRef, chatDialogOpenerRef, streamStalledRef, streamDeliveredRef,
    updateTrackedMessages,
  } = state
  useEffect(() => {
    if (!renameTarget && !deleteTarget) return
    const dialog = chatDialogRef.current
    const opener = chatDialogOpenerRef.current
    const focusable = () => Array.from(dialog?.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), [tabindex="0"]'
    ) ?? [])
    focusable()[0]?.focus()
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setRenameTarget(null)
        setRenameTitle('')
        setDeleteTarget(null)
      }
      if (event.key !== 'Tab') return
      const items = focusable()
      const first = items[0]
      const last = items[items.length - 1]
      if (!first || !last) return
      if (!dialog?.contains(document.activeElement)) {
        event.preventDefault()
        ;(event.shiftKey ? last : first).focus()
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      if (opener?.isConnected) opener.focus()
    }
  }, [renameTarget, deleteTarget])

  const setAssistantContent = (id: string, content: string, pending: boolean) => {
    updateTrackedMessages((current) =>
      current.map((message) =>
        message.id === id
          ? { ...message, content, pending }
          : message
      )
    )
  }

  const frameSizeForBacklog = (backlog: number, elapsedMs: number) => {
    const charsPerSecond =
      backlog > 1200 ? 420 :
      backlog > 600 ? 320 :
      backlog > 220 ? 240 :
      170
    return Math.max(1, Math.floor((charsPerSecond * Math.max(elapsedMs, 16)) / 1000))
  }

  const scheduleAssistantTyping = (id: string) => {
    const state = assistantTypingRef.current.get(id)
    if (!state || state.rafId != null) return

    state.rafId = window.requestAnimationFrame((timestamp) => {
      const currentState = assistantTypingRef.current.get(id)
      if (!currentState) return

      currentState.rafId = null
      const elapsed = currentState.lastFrameAt == null ? 16 : timestamp - currentState.lastFrameAt
      currentState.lastFrameAt = timestamp

      const remaining = currentState.target.length - currentState.displayed.length
      if (remaining > 0) {
        const nextLength = currentState.displayed.length + Math.min(remaining, frameSizeForBacklog(remaining, elapsed))
        currentState.displayed = currentState.target.slice(0, nextLength)
        setAssistantContent(id, currentState.displayed, true)
      }

      if (currentState.displayed.length < currentState.target.length) {
        scheduleAssistantTyping(id)
        return
      }

      if (currentState.finishing) {
        setAssistantContent(id, currentState.displayed, false)
        assistantTypingRef.current.delete(id)
      }
    })
  }

  const appendAssistantDelta = (id: string, text: string, options: { replace?: boolean; finish?: boolean } = {}) => {
    const existingContent = messagesRef.current.find((message) => message.id === id)?.content || ''
    const existingState = assistantTypingRef.current.get(id)
    const state = existingState || {
      target: existingContent,
      displayed: existingContent,
      finishing: false,
      rafId: null,
      lastFrameAt: null,
    }

    if (options.replace) {
      state.target = text
      state.displayed = ''
      state.lastFrameAt = null
      setAssistantContent(id, '', true)
    } else {
      state.target += text
    }

    if (options.finish) state.finishing = true
    assistantTypingRef.current.set(id, state)
    scheduleAssistantTyping(id)
  }

  const revealAssistantMessage = (id: string, answer: string) => {
    appendAssistantDelta(id, answer, { replace: true, finish: true })
  }

  const finishAssistantMessage = (id: string) => {
    const state = assistantTypingRef.current.get(id)
    if (state) {
      state.finishing = true
      scheduleAssistantTyping(id)
      return
    }
    updateTrackedMessages((current) =>
      current.map((message) =>
        message.id === id ? { ...message, pending: false } : message
      )
    )
  }

  const handleStreamEvent = (rawEvent: string, assistantId: string) => {
    const lines = rawEvent.split('\n')
    const eventName = lines
      .find((line) => line.startsWith('event:'))
      ?.replace('event:', '')
      .trim()
    const dataText = lines
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.replace('data:', '').trimStart())
      .join('\n')

    if (!eventName) return { type: 'ignored' as const }
    if (!dataText) throw new Error(`AI stream ${eventName} event had no data`)

    let data: {
      text?: string
      message?: string
      code?: string
      charged?: boolean | null
      retryable?: boolean
      credits?: number
      contextStats?: ChatContextStats | null
      guavaCredits?: GuavaCreditSnapshot
      aiCredits?: GuavaCreditSnapshot
      replayed?: boolean
    }
    try {
      data = JSON.parse(dataText)
    } catch {
      throw new Error(`AI stream ${eventName} event contained invalid data`)
    }
    if (eventName === 'delta') {
      const text = data.text || ''
      appendAssistantDelta(assistantId, text)
      return { type: 'delta' as const, text }
    }
    if (eventName === 'done') {
      setContextStats(data.contextStats || null)
      if (data.contextStats) setLiveStats(data.contextStats)
      const creditSnapshot = data.guavaCredits ?? data.aiCredits
      setCreditsRemaining(creditSnapshot?.available ?? null)
      publishGuavaCredits(creditSnapshot)
      finishAssistantMessage(assistantId)
      return { type: 'done' as const, contextStats: data.contextStats || null }
    }
    if (eventName === 'error') {
      const failure = chatFailureFromStreamEvent(data)
      throw new ChatRequestError(
        failure, failure.serverMessage || 'The AI stream stopped unexpectedly.'
      )
    }
    return { type: 'ignored' as const }
  }

  const streamAssistantMessage = async (
    assistantId: string,
    payloadMessages: Array<{ role: 'user' | 'assistant'; content: string }>,
    idempotencyKey: string,
    chatId: string
  ) => {
    const controller = new AbortController()
    activeStreamAbortRef.current?.abort()
    activeStreamAbortRef.current = controller
    let idleTimer = 0
    const armIdle = () => {
      window.clearTimeout(idleTimer)
      idleTimer = window.setTimeout(() => { streamStalledRef.current = true; controller.abort() }, STREAM_IDLE_TIMEOUT_MS)
    }
    // Also bound a connection that never returns response headers.
    armIdle()
    try {
      const response = await authenticatedFetch('/forecasts/insights/chat/stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({ chatId, messages: payloadMessages }),
        signal: controller.signal,
      })
      // response.status is the whole difference between "wait a moment" and
      // "buy credits". Reading it is what lets sendPrompt refuse to re-bill a
      // request that can never succeed.
      if (!response.ok) throw await chatRequestErrorFrom(response)
      if (!response.body) {
        throw new ChatRequestError({ kind: 'transient' }, 'The AI stream returned no body')
      }

      const reader = response.body.getReader()
      armIdle()
      const decoder = new TextDecoder()
      let buffer = ''
      let answer = ''
      let streamedContextStats: ChatContextStats | null = null
      let sawDone = false

      const processEvent = (event: string) => {
        const parsed = handleStreamEvent(event, assistantId)
        if (parsed.type === 'delta') {
          if (parsed.text.trim()) streamDeliveredRef.current = true
          answer += parsed.text
        } else if (parsed.type === 'done') {
          sawDone = true
          streamedContextStats = parsed.contextStats
        }
      }

      while (true) {
        const { value, done } = await reader.read()
        if (done) break
        armIdle()
        buffer += decoder.decode(value, { stream: true })

        const events = buffer.split('\n\n')
        buffer = events.pop() || ''
        for (const event of events) {
          processEvent(event)
        }
      }

      buffer += decoder.decode()
      if (buffer.trim()) {
        processEvent(buffer)
      }
      if (!sawDone) throw new Error('AI stream ended before its completion event')

      return { answer, contextStats: streamedContextStats }
    } finally {
      window.clearTimeout(idleTimer)
      if (activeStreamAbortRef.current === controller) {
        activeStreamAbortRef.current = null
      }
    }
  }

  return { ...state, revealAssistantMessage, finishAssistantMessage, streamAssistantMessage } as const
}
