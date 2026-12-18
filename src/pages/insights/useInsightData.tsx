import { readApiError, describeApiError } from '@/lib/apiErrors'
import { useEffect, useCallback } from 'react'
import api from '@/lib/api'
import { publishGuavaCredits } from '@/lib/creditEvents'
import { resolveRefreshOutcome, insightRefreshErrorNotice, type InsightCacheStatus } from '@/lib/insightRefresh'
import { writeScopedStorage } from '@/lib/chatStorage'
import { type InsightReadResponse, type InsightRefreshResponse, type InsightChat, withMessageIds, mergeChats, loadLocalChatList, createInsightRefreshKey } from '@/components/insights/chatModel'
import { useChatSession } from '@/pages/insights/useChatSession'

export function useInsightData() {
  const state = useChatSession()
  const {
    storageScopeId, currentStorageKey, listStorageKey, setInsights, setIsLoading,
    setIsRefreshing, setInsightsFailureCopy, setInsightsError, setInsightsRetryKind,
    setCacheStatus, setInsufficientNotice, setInsightNotice, refreshInFlightRef,
    setCreditsRemaining, setHasData, setLastUpdated, messages, chats, setChats, activeChatId,
    isChatsLoading, setIsChatsLoading, chatPage, setChatPage, hasMoreChats, setHasMoreChats,
    contextStats, scrollToBottomBehaviorRef, scrollFrameRef, activeChatIdRef, isChatLoadingRef,
    insightRefreshKeyRef, activeStreamAbortRef, didInitialChatSelectionRef, hasConversation,
    hasConversationRef, chatNotice, setChatNotice, scrollRevision, cooldownUntil,
    setCooldownUntil, setCooldownSeconds, isMountedRef, slowTimerRef, cooldownUntilRef,
    requestScrollToBottom, scrollChatToBottom, cancelAssistantTyping, openChat,
  } = state
  const applyInsightPayload = useCallback((
    data: { insights?: unknown; generatedAt?: unknown },
    nextCacheStatus: InsightCacheStatus
  ) => {
    const outcome = resolveRefreshOutcome({ ...data, cacheStatus: nextCacheStatus })
    setInsights(outcome.insights)
    setHasData(outcome.insights.length > 0)
    setCacheStatus(nextCacheStatus)
    setLastUpdated(outcome.generatedAt)
  }, [])

  const loadInsights = useCallback(async () => {
    setIsLoading(true)
    try {
      const { data } = await api.get<InsightReadResponse>('/forecasts/insights')
      const nextStatus: InsightCacheStatus = ['fresh', 'stale', 'empty', 'unconfigured', 'insufficient_data'].includes(data?.cacheStatus)
        ? data.cacheStatus
        : Array.isArray(data?.insights) && data.insights.length > 0
          ? 'fresh'
          : 'empty'
      applyInsightPayload(data, nextStatus)
      setInsightNotice(nextStatus === 'stale' || data.requiresRefresh ? resolveRefreshOutcome({ ...data, cacheStatus: 'stale' }).notice : '')
      setInsightsError(false)
    } catch {
      // Keep any previously loaded insights visible, but surface the failure honestly.
      setInsightsRetryKind('load')
      setInsightNotice('Insights are unavailable right now. Please try again.')
      setInsightsError(true)
    } finally {
      setIsLoading(false)
    }
  }, [applyInsightPayload])

  const refreshInsights = useCallback(async () => {
    if (refreshInFlightRef.current) return
    refreshInFlightRef.current = true
    setIsRefreshing(true)
    setInsightsError(false)
    setInsightsFailureCopy(null)
    const idempotencyKey = insightRefreshKeyRef.current ?? createInsightRefreshKey()
    insightRefreshKeyRef.current = idempotencyKey

    try {
      const { data } = await api.post<InsightRefreshResponse>(
        '/forecasts/insights/refresh',
        {},
        { headers: { 'Idempotency-Key': idempotencyKey }, timeout: 90_000 }
      )
      const outcome = resolveRefreshOutcome(data)
      setInsufficientNotice(outcome.status === 'insufficient_data' ? outcome.body : null)
      setInsightNotice(outcome.notice)
      if (outcome.status === 'insufficient_data') setCacheStatus(outcome.status)
      else applyInsightPayload(data, outcome.status)
      const creditSnapshot = data.guavaCredits ?? data.aiCredits
      setCreditsRemaining(creditSnapshot?.available ?? null)
      publishGuavaCredits(creditSnapshot)
      insightRefreshKeyRef.current = null
      setInsightsError(false)
    } catch (error) {
      setInsightsRetryKind('refresh')
      const info = readApiError(error)
      const copy = info.offline ? null : describeApiError(info)
      setInsightsFailureCopy(copy)
      setInsightNotice(copy ? `${copy.title}. ${copy.body}` : insightRefreshErrorNotice(error))
      setInsightsError(true)
    } finally {
      refreshInFlightRef.current = false
      setIsRefreshing(false)
    }
  }, [applyInsightPayload])

  const loadChats = useCallback(async () => {
    setIsChatsLoading(true)
    try {
      const { data } = await api.get('/insight-chats', {
        params: { archived: true, page: 1, limit: 30 },
      })
      const loadedChats: InsightChat[] = (data.chats || []).map(withMessageIds)
      const mergedChats = mergeChats(loadedChats, loadLocalChatList(listStorageKey, storageScopeId))
      setChats(mergedChats)
      setChatPage(1)
      setHasMoreChats(Boolean(data.pagination?.hasMore))

      if (isChatLoadingRef.current) return

      const savedActive = mergedChats.find((chat) => chat._id === activeChatIdRef.current)
      const firstActive = mergedChats.find((chat) => !chat.archived)

      if (!hasConversationRef.current && savedActive) {
        await openChat(savedActive)
      } else if (!didInitialChatSelectionRef.current && !hasConversationRef.current && firstActive) {
        await openChat(firstActive)
      }
      didInitialChatSelectionRef.current = true
    } catch {
      // Local storage keeps the current chat usable if the API is unavailable.
    } finally {
      setIsChatsLoading(false)
    }
  }, [listStorageKey, openChat, storageScopeId])

  const loadMoreChats = useCallback(async () => {
    if (isChatsLoading || !hasMoreChats) return
    setIsChatsLoading(true)
    const nextPage = chatPage + 1
    try {
      const { data } = await api.get('/insight-chats', {
        params: { archived: true, page: nextPage, limit: 30 },
      })
      const loadedChats: InsightChat[] = (data.chats || []).map(withMessageIds)
      setChats((current) => mergeChats(loadedChats, current))
      setChatPage(nextPage)
      setHasMoreChats(Boolean(data.pagination?.hasMore))
    } catch {
      setChatNotice('Could not load older chats. Please try again.')
    } finally {
      setIsChatsLoading(false)
    }
  }, [chatPage, hasMoreChats, isChatsLoading])

  useEffect(() => {
    loadInsights()
  }, [loadInsights])

  useEffect(() => {
    loadChats()
  }, [loadChats])

  useEffect(() => {
    if (hasConversation) requestScrollToBottom('auto')
  }, [hasConversation, requestScrollToBottom])

  useEffect(() => {
    const behavior = scrollToBottomBehaviorRef.current
    if (!behavior || !hasConversation) return

    if (scrollFrameRef.current != null) {
      window.cancelAnimationFrame(scrollFrameRef.current)
      scrollFrameRef.current = null
    }

    let secondFrame: number | null = null
    const firstFrame = window.requestAnimationFrame(() => {
      scrollChatToBottom(behavior)
      secondFrame = window.requestAnimationFrame(() => {
        scrollChatToBottom(behavior)
        scrollToBottomBehaviorRef.current = null
        scrollFrameRef.current = null
      })
      scrollFrameRef.current = secondFrame
    })

    scrollFrameRef.current = firstFrame

    return () => {
      window.cancelAnimationFrame(firstFrame)
      if (secondFrame != null) window.cancelAnimationFrame(secondFrame)
      if (scrollFrameRef.current === firstFrame || scrollFrameRef.current === secondFrame) {
        scrollFrameRef.current = null
      }
    }
  }, [hasConversation, messages.length, scrollChatToBottom, scrollRevision])

  useEffect(() => {
    if (messages.some((message) => message.pending)) return
    if (!currentStorageKey || !storageScopeId) return

    // Failure markers describe one attempt, not the conversation, so they are
    // not carried into storage. The partial answer above them is.
    const storedMessages = messages
      .filter((message) => message.id !== 'welcome' || messages.length === 1)
      .slice(-80)
      .map((message) => ({
        id: message.id,
        role: message.role,
        content: message.content,
        pending: false,
      }))

    writeScopedStorage(currentStorageKey, {
      scopeId: storageScopeId,
      activeChatId,
      messages: storedMessages,
      contextStats,
      updatedAt: new Date().toISOString(),
    })
  }, [activeChatId, messages, contextStats, currentStorageKey, storageScopeId])

  useEffect(() => {
    if (!listStorageKey || !storageScopeId) return
    writeScopedStorage(listStorageKey, {
      scopeId: storageScopeId,
      chats: chats.slice(0, 20).map((chat) => ({
        ...chat,
        messages: chat.messages.slice(-20).map((message) => ({ ...message, pending: false })),
      })),
      updatedAt: new Date().toISOString(),
    })
  }, [chats, listStorageKey, storageScopeId])

  // The rate limiter is per-minute and per-user. Inviting a retry inside the
  // window just spends another token, so the composer stays shut until it lifts.
  useEffect(() => {
    cooldownUntilRef.current = cooldownUntil
    if (!cooldownUntil) {
      setCooldownSeconds(0)
      return
    }
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000))
      setCooldownSeconds(remaining)
      if (remaining === 0) setCooldownUntil(null)
    }
    tick()
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [cooldownUntil])

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
      if (slowTimerRef.current !== null) window.clearTimeout(slowTimerRef.current)
      activeStreamAbortRef.current?.abort()
      activeStreamAbortRef.current = null
      cancelAssistantTyping()
      if (scrollFrameRef.current != null) {
        window.cancelAnimationFrame(scrollFrameRef.current)
        scrollFrameRef.current = null
      }
    }
  }, [cancelAssistantTyping])

  useEffect(() => {
    if (!chatNotice) return
    const timer = window.setTimeout(() => setChatNotice(null), 3200)
    return () => window.clearTimeout(timer)
  }, [chatNotice])

  return { ...state, loadInsights, refreshInsights, loadMoreChats } as const
}
