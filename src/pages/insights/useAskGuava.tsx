import { DEFAULT_RATE_LIMIT_SECONDS, chatFailureFrom, chatFailureCopy, type ChatFailure } from '@/lib/chatFailure'
import { useEffect, useCallback } from 'react'
import api from '@/lib/api'
import { publishGuavaCredits } from '@/lib/creditEvents'
import { trailingChatWindow } from '@/lib/chatWindow'
import { type ChatMessage, EMPTY_ANSWER, STILL_WORKING_AFTER_MS, RECOVERABLE_FAILURES, messagesForApi, createChatRequestKey } from '@/components/insights/chatModel'
import { useChatHistory } from '@/pages/insights/useChatHistory'

export function useAskGuava() {
  const state = useChatHistory()
  const {
    cacheStatus, setCreditsRemaining, setInput, setIsChatLoading, contextStats, setContextStats,
    liveStats, liveStatsFailed, messagesRef, contextStatsRef, isChatLoadingRef,
    activeStreamAbortRef, setChatStatus, setCooldownUntil, isMountedRef, userCancelledRef,
    streamStalledRef, slowTimerRef, streamDeliveredRef, cooldownUntilRef, chatRequestKeyRef,
    sendPromptRef, setTrackedMessages, updateTrackedMessages, requestScrollToBottom,
    revealAssistantMessage, finishAssistantMessage, streamAssistantMessage, saveChat,
    ensureActiveChat,
  } = state
  const applyChatFailure = (assistantId: string, failure: ChatFailure) => {
    // Never replace what is already on screen. A drop nine hundred characters
    // into a useful answer used to erase all of it and leave one generic line,
    // for a turn the customer had already been charged for.
    finishAssistantMessage(assistantId)
    updateTrackedMessages((current) =>
      current.map((message) => (message.id === assistantId ? { ...message, failure } : message))
    )
    if (failure.kind === 'rate-limited' || failure.kind === 'busy') {
      setCooldownUntil(Date.now() + (failure.retryAfterSeconds ?? DEFAULT_RATE_LIMIT_SECONDS) * 1000)
    }
    setChatStatus(`${chatFailureCopy(failure).title}. ${chatFailureCopy(failure).detail}`)
  }

  const stopAnswer = useCallback(() => {
    userCancelledRef.current = true
    activeStreamAbortRef.current?.abort()
  }, [])

  const retryFailedAnswer = useCallback((assistantId: string) => {
    const current = messagesRef.current
    const index = current.findIndex((message) => message.id === assistantId)
    if (index < 1) return
    const question = current[index - 1].role === 'user' ? current[index - 1].content : ''
    if (!question) return
    // A provider-interrupted answer offers an explicit new paid ask; all free
    // recovery buttons retain the original key, including a charged 401.
    if (current[index].failure?.kind === 'interrupted') chatRequestKeyRef.current = null
    // Drop the failed turn so the retry does not stack a second copy of the
    // same question; the idempotency key is what keeps it from being re-billed.
    setTrackedMessages(current.slice(0, index - 1))
    sendPromptRef.current(question)
  }, [setTrackedMessages])

  const sendPrompt = async (prompt: string) => {
    const trimmed = prompt.trim()
    if (!trimmed || isChatLoadingRef.current) return
    if (cooldownUntilRef.current && cooldownUntilRef.current > Date.now()) return

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
    }
    const assistantId = `assistant-${Date.now()}`
    const assistantMessage: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      pending: true,
    }
    const currentMessages = messagesRef.current
    const nextMessages = [...currentMessages, userMessage]

    requestScrollToBottom('smooth')
    setTrackedMessages([...nextMessages, assistantMessage])
    setInput('')
    isChatLoadingRef.current = true
    userCancelledRef.current = false
    streamDeliveredRef.current = false
    streamStalledRef.current = false
    slowTimerRef.current = window.setTimeout(() => {
      updateTrackedMessages((current) => current.map((message) =>
        message.id === assistantId && message.pending && !message.content ? { ...message, slow: true } : message))
    }, STILL_WORKING_AFTER_MS)
    setIsChatLoading(true)
    setChatStatus('Guava is working on your answer.')

    let streamFailure: ChatFailure | undefined
    try {
      const chatId = await ensureActiveChat(nextMessages)
      // Stop can precede the stream controller while a new chat is being saved.
      if (userCancelledRef.current) throw new DOMException('Stopped before requesting an answer', 'AbortError')
      const payloadMessages = trailingChatWindow(messagesForApi(nextMessages))
      const conversationText = JSON.stringify(payloadMessages)
      const fingerprint = globalThis.crypto?.subtle
        ? Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(conversationText))))
          .map((byte) => byte.toString(16).padStart(2, '0')).join('')
        : conversationText
      const signature = `${chatId}::${fingerprint}`
      if (chatRequestKeyRef.current?.signature !== signature) {
        chatRequestKeyRef.current = { signature, key: createChatRequestKey() }
      }
      const idempotencyKey = chatRequestKeyRef.current.key
      if (userCancelledRef.current) throw new DOMException('Stopped before requesting an answer', 'AbortError')

      try {
        const streamed = await streamAssistantMessage(
          assistantId,
          payloadMessages,
          idempotencyKey,
          chatId
        )
        if (!isMountedRef.current) return
        // A done event with no delta text is an empty answer, not a pending
        // one. Say so, and say the same thing the server just saved.
        const answer = streamed.answer.trim() || EMPTY_ANSWER
        if (!streamed.answer.trim()) revealAssistantMessage(assistantId, EMPTY_ANSWER)
        const stats = streamed.contextStats || contextStatsRef.current
        chatRequestKeyRef.current = null
        setChatStatus('Guava has finished this answer.')
        await saveChat(
          chatId,
          [...nextMessages, { ...assistantMessage, content: answer, pending: false }],
          stats
        )
      } catch (streamError) {
        const failure = chatFailureFrom(streamError, userCancelledRef.current, streamDeliveredRef.current, streamStalledRef.current)
        streamFailure = failure
        // The fallback is a second billable request. It is only worth issuing
        // when the failure could plausibly resolve: a 402, 403 or 429 cannot,
        // a stopped answer was not wanted, and an unmounted page has nowhere to
        // render what it would pay for.
        if (!isMountedRef.current || !RECOVERABLE_FAILURES.has(failure.kind)) throw streamError

        const { data } = await api.post(
          '/forecasts/insights/chat',
          { chatId, messages: payloadMessages },
          {
            headers: { 'Idempotency-Key': idempotencyKey },
            // The stream and the insight refresh both allow 90s. On the axios
            // default of 20s the client gave up while the server finished and
            // committed the charge: billed, and shown a failure.
            timeout: 90_000,
          }
        )
        if (!isMountedRef.current) return
        const creditSnapshot = data.guavaCredits ?? data.aiCredits
        setCreditsRemaining(creditSnapshot?.available ?? null)
        publishGuavaCredits(creditSnapshot)
        setContextStats(data.contextStats || null)
        // A retry with the same idempotency key either replays the already
        // committed full result or safely reruns a refunded stream. Replace any
        // partial stream rather than leaving a truncated paid answer visible.
        revealAssistantMessage(assistantId, data.answer || EMPTY_ANSWER)
        chatRequestKeyRef.current = null
        setChatStatus('Guava has finished this answer.')
        await saveChat(
          chatId,
          [...nextMessages, { ...assistantMessage, content: data.answer || EMPTY_ANSWER, pending: false }],
          data.contextStats || null
        )
      }
    } catch (error) {
      if (!isMountedRef.current) return
      const failure = chatFailureFrom(error, userCancelledRef.current, streamDeliveredRef.current, streamStalledRef.current)
      // A failed fallback cannot settle a charge the stream explicitly left unknown.
      if (streamFailure?.charged === null) failure.charged = null
      if (failure.kind === 'transient' && failure.charged === false && !failure.serverMessage) {
        failure.serverMessage = streamFailure?.serverMessage
      }
      // A refusal is settled: the same question later is a new request, so it
      // must not reuse a key the server would replay.
      if (failure.charged !== true && (failure.kind === 'out-of-credits' || failure.kind === 'not-permitted' || failure.kind === 'session-ended' || ['interrupted', 'billing-read-only', 'cafe-access', 'daily-limit', 'busy', 'invalid-request', 'payload-too-large', 'ai-unavailable'].includes(failure.kind))) {
        chatRequestKeyRef.current = null
      }
      applyChatFailure(assistantId, failure)
    } finally {
      if (slowTimerRef.current !== null) window.clearTimeout(slowTimerRef.current)
      slowTimerRef.current = null
      isChatLoadingRef.current = false
      userCancelledRef.current = false
      if (isMountedRef.current) setIsChatLoading(false)
    }
  }

  useEffect(() => {
    sendPromptRef.current = sendPrompt
  })

  // A stable handle for the memoised composer. sendPrompt is a fresh closure on
  // every render, so passing it directly re-rendered the composer — and the
  // textarea the user is trying to type into — on every streamed frame.
  const submitPrompt = useCallback((prompt: string) => sendPromptRef.current(prompt), [])
  const unavailable = cacheStatus === 'unconfigured'
  const shownContextStats = liveStats ?? (liveStatsFailed ? null : contextStats)

  return { ...state, stopAnswer, retryFailedAnswer, submitPrompt, unavailable, shownContextStats } as const
}
