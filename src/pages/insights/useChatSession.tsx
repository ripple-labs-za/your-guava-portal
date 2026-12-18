import { type ApiErrorCopy } from '@/lib/apiErrors'
import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import api from '@/lib/api'
import { type InsightCacheStatus } from '@/lib/insightRefresh'
import { getInsightChatStorageKeys } from '@/lib/chatStorage'
import { useAuth } from '@/hooks/useAuth'
import { type Insight, type ChatMessage, type ChatContextStats, type InsightChat, type AssistantTypingState, WELCOME_MESSAGE, withMessageIds, mergeChats, loadLocalChatList, loadCurrentChat, isLocalChat } from '@/components/insights/chatModel'

export function useChatSession() {
  const { user } = useAuth()
  const storageKeys = useMemo(
    () =>
      user
        ? getInsightChatStorageKeys({ userId: user.id, orgId: user.orgId, cafeId: user.activeCafeId })
        : null,
    [user]
  )
  const storageScopeId = storageKeys?.scopeId
  const currentStorageKey = storageKeys?.current
  const listStorageKey = storageKeys?.list
  // Only the useState initialisers below read this. As a bare call it ran on
  // every render — a synchronous localStorage read plus a JSON.parse of up to
  // eighty saved messages, repeated on every animation frame of a streaming
  // answer, which is exactly when the page must stay responsive.
  const initialStoredChat = useMemo(
    () => loadCurrentChat(currentStorageKey, storageScopeId),
    [currentStorageKey, storageScopeId]
  )
  const [insights, setInsights] = useState<Insight[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [insightsFailureCopy, setInsightsFailureCopy] = useState<ApiErrorCopy | null>(null)
  const [insightsError, setInsightsError] = useState(false)
  const [insightsRetryKind, setInsightsRetryKind] = useState<'load' | 'refresh'>('load')
  const [cacheStatus, setCacheStatus] = useState<InsightCacheStatus>('empty')
  const [insufficientNotice, setInsufficientNotice] = useState<string | null>(null)
  const [insightNotice, setInsightNotice] = useState('')
  const refreshInFlightRef = useRef(false)
  const [creditsRemaining, setCreditsRemaining] = useState<number | null>(null)
  const [hasData, setHasData] = useState(true)
  const [lastUpdated, setLastUpdated] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
      if (!Array.isArray(initialStoredChat?.messages)) return [WELCOME_MESSAGE]

      const storedMessages = initialStoredChat.messages
        .filter((message: Partial<ChatMessage>) =>
          message &&
          (message.role === 'user' || message.role === 'assistant') &&
          typeof message.content === 'string'
        )
        .slice(-80)
        .map((message: ChatMessage) => ({ ...message, pending: false }))

      return storedMessages.length ? storedMessages : [WELCOME_MESSAGE]
  })
  const [input, setInput] = useState('')
  const [isChatLoading, setIsChatLoading] = useState(false)
  const [chats, setChats] = useState<InsightChat[]>(() => loadLocalChatList(listStorageKey, storageScopeId))
  const [activeChatId, setActiveChatId] = useState<string | null>(initialStoredChat?.activeChatId || null)
  const [isChatsLoading, setIsChatsLoading] = useState(false)
  const [chatPage, setChatPage] = useState(1)
  const [hasMoreChats, setHasMoreChats] = useState(false)
  const [contextStats, setContextStats] = useState<ChatContextStats | null>(initialStoredChat?.contextStats || null)
  const [liveStats, setLiveStats] = useState<ChatContextStats | null>(null)
  const [liveStatsFailed, setLiveStatsFailed] = useState(false)
  useEffect(() => {
    let active = true
    setLiveStats(null)
    setLiveStatsFailed(false)
    api.get<{ contextStats: ChatContextStats }>('/forecasts/insights/context')
      .then(({ data }) => { if (active) setLiveStats(data.contextStats ?? null) })
      .catch(() => { if (active) setLiveStatsFailed(true) })
    return () => { active = false }
  }, [storageScopeId])
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const chatScrollRef = useRef<HTMLDivElement>(null)
  const messageRefs = useRef(new Map<string, HTMLDivElement>())
  const assistantTypingRef = useRef(new Map<string, AssistantTypingState>())
  const scrollToBottomBehaviorRef = useRef<ScrollBehavior | null>(null)
  const scrollFrameRef = useRef<number | null>(null)
  const activeChatIdRef = useRef<string | null>(activeChatId)
  const messagesRef = useRef<ChatMessage[]>(messages)
  const contextStatsRef = useRef<ChatContextStats | null>(contextStats)
  const isChatLoadingRef = useRef(false)
  const insightRefreshKeyRef = useRef<string | null>(null)
  const activeStreamAbortRef = useRef<AbortController | null>(null)
  const didInitialChatSelectionRef = useRef(false)
  const hasConversation = messages.some((message) => message.id !== 'welcome')
  const hasConversationRef = useRef(hasConversation)
  const [renameTarget, setRenameTarget] = useState<InsightChat | null>(null)
  const [renameTitle, setRenameTitle] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<InsightChat | null>(null)
  const chatDialogRef = useRef<HTMLDivElement>(null)
  const chatDialogOpenerRef = useRef<HTMLElement | null>(null)
  const [chatNotice, setChatNotice] = useState<string | null>(null)
  const cappedLocalChat = chats.some((chat) => chat._id === activeChatId && chat.saveLimitReached === true)
  const saveLimitNotice = cappedLocalChat
    ? 'You have reached the limit of 100 saved chats for this location. The latest 20 messages of this conversation are kept on this device only. Delete a saved chat, then start a new chat to save to your account.'
    : null
  const [scrollRevision, setScrollRevision] = useState(0)
  const [chatStatus, setChatStatus] = useState('')
  const [cooldownUntil, setCooldownUntil] = useState<number | null>(null)
  const [cooldownSeconds, setCooldownSeconds] = useState(0)
  const isMountedRef = useRef(true)
  const userCancelledRef = useRef(false)
  const streamStalledRef = useRef(false)
  const slowTimerRef = useRef<number | null>(null)
  const streamDeliveredRef = useRef(false)
  const cooldownUntilRef = useRef<number | null>(null)
  // One question keeps one idempotency key across every attempt, including a
  // user-initiated retry. Minting a fresh key on retry made the second attempt
  // a separate paid reservation for an answer already charged for.
  const chatRequestKeyRef = useRef<{ signature: string; key: string } | null>(null)
  const sendPromptRef = useRef<(prompt: string) => void>(() => {})

  useEffect(() => {
    activeChatIdRef.current = activeChatId
  }, [activeChatId])

  useEffect(() => {
    messagesRef.current = messages
    hasConversationRef.current = hasConversation
  }, [messages, hasConversation])

  useEffect(() => {
    contextStatsRef.current = contextStats
  }, [contextStats])

  const setActiveChat = useCallback((chatId: string | null) => {
    activeChatIdRef.current = chatId
    setActiveChatId(chatId)
  }, [])

  const setTrackedMessages = useCallback((nextMessages: ChatMessage[]) => {
    messagesRef.current = nextMessages
    hasConversationRef.current = nextMessages.some((message) => message.id !== 'welcome')
    setMessages(nextMessages)
  }, [])

  const updateTrackedMessages = useCallback((updater: (current: ChatMessage[]) => ChatMessage[]) => {
    setMessages((current) => {
      const nextMessages = updater(current)
      messagesRef.current = nextMessages
      hasConversationRef.current = nextMessages.some((message) => message.id !== 'welcome')
      return nextMessages
    })
  }, [])

  const setMessageNode = useCallback((messageId: string, node: HTMLDivElement | null) => {
    if (node) messageRefs.current.set(messageId, node)
    else messageRefs.current.delete(messageId)
  }, [])

  const requestScrollToBottom = useCallback((behavior: ScrollBehavior = 'auto') => {
    scrollToBottomBehaviorRef.current = behavior
    setScrollRevision((current) => current + 1)
  }, [])

  const scrollChatToBottom = useCallback((behavior: ScrollBehavior) => {
    const scrollEl = chatScrollRef.current
    if (!scrollEl) return

    const top = scrollEl.scrollHeight
    if (typeof scrollEl.scrollTo === 'function') {
      scrollEl.scrollTo({ top, behavior })
    } else {
      scrollEl.scrollTop = top
    }

    if (messagesEndRef.current && typeof messagesEndRef.current.scrollIntoView === 'function') {
      messagesEndRef.current.scrollIntoView({ behavior, block: 'end' })
    }
  }, [])

  const cancelAssistantTyping = useCallback((messageId?: string) => {
    const targets = messageId
      ? [[messageId, assistantTypingRef.current.get(messageId)] as const]
      : Array.from(assistantTypingRef.current.entries())

    targets.forEach(([id, state]) => {
      if (state?.rafId != null) window.cancelAnimationFrame(state.rafId)
      assistantTypingRef.current.delete(id)
    })
  }, [])

  // Replacing the transcript while a stream is in flight used to strand it: the
  // remaining deltas landed on a message that no longer existed, the header
  // stats of the newly opened chat were overwritten, and the composer stayed
  // locked until the orphan finished. Treat the switch as a cancellation.
  const cancelInFlightStream = useCallback(() => {
    if (!isChatLoadingRef.current) return
    userCancelledRef.current = true
    activeStreamAbortRef.current?.abort()
  }, [])

  const applyChat = useCallback((chat: InsightChat) => {
    cancelInFlightStream()
    cancelAssistantTyping()
    const normalized = withMessageIds(chat)
    setActiveChat(normalized._id)
    setTrackedMessages(normalized.messages.length ? normalized.messages : [WELCOME_MESSAGE])
    setContextStats(normalized.contextStats || null)
    setInput('')
    requestScrollToBottom('auto')
  }, [cancelAssistantTyping, cancelInFlightStream, requestScrollToBottom, setActiveChat, setTrackedMessages])

  // The API finishes a paid answer even if its reader stopped. Recover a
  // matching extension on remount without posting, replaying or changing chats.
  useEffect(() => {
    const id = initialStoredChat?.activeChatId
    const snapshot = messagesRef.current
    const last = snapshot[snapshot.length - 1]
    const question = snapshot[snapshot.length - 2]
    if (!id || isLocalChat(id) || last?.role !== 'assistant' || !last.content || question?.role !== 'user') return
    let cancelled = false
    api.get<{ chat: InsightChat }>(`/insight-chats/${id}`).then(({ data }) => {
      if (cancelled || activeChatIdRef.current !== id || isChatLoadingRef.current || messagesRef.current !== snapshot) return
      if (data.chat?._id !== id) return
      const remote = data.chat.messages
      const answer = remote[remote.length - 1]
      const prompt = remote[remote.length - 2]
      if (prompt?.role !== 'user' || prompt.content !== question.content || answer?.role !== 'assistant') return
      if (answer.content.length <= last.content.length || !answer.content.startsWith(last.content)) return
      setTrackedMessages([...snapshot.slice(0, -1), { ...last, content: answer.content }])
    }).catch(() => { /* Keep the device copy when offline. */ })
    return () => { cancelled = true }
  }, [initialStoredChat, setTrackedMessages])

  const openChat = useCallback(async (chat: InsightChat) => {
    if (isLocalChat(chat._id)) {
      applyChat(chat)
      return
    }

    // Cached scoped messages keep selection responsive, while the detail read
    // remains authoritative and prevents list responses from carrying every
    // conversation transcript.
    if (chat.messages.length > 0) applyChat(chat)
    try {
      const { data } = await api.get(`/insight-chats/${chat._id}`)
      const detailedChat = withMessageIds(data.chat)
      setChats((current) => mergeChats([detailedChat], current))
      applyChat(detailedChat)
    } catch {
      if (chat.messages.length === 0) {
        setChatNotice('Could not load this chat. Please try again.')
      }
    }
  }, [applyChat])

  return {
    storageScopeId, currentStorageKey, listStorageKey, insights, setInsights, isLoading,
    setIsLoading, isRefreshing, setIsRefreshing, insightsFailureCopy, setInsightsFailureCopy,
    insightsError, setInsightsError, insightsRetryKind, setInsightsRetryKind, cacheStatus,
    setCacheStatus, insufficientNotice, setInsufficientNotice, insightNotice, setInsightNotice,
    refreshInFlightRef, creditsRemaining, setCreditsRemaining, hasData, setHasData, lastUpdated,
    setLastUpdated, messages, input, setInput, isChatLoading, setIsChatLoading, chats, setChats,
    activeChatId, isChatsLoading, setIsChatsLoading, chatPage, setChatPage, hasMoreChats,
    setHasMoreChats, contextStats, setContextStats, liveStats, setLiveStats, liveStatsFailed,
    messagesEndRef, chatScrollRef, assistantTypingRef, scrollToBottomBehaviorRef,
    scrollFrameRef, activeChatIdRef, messagesRef, contextStatsRef, isChatLoadingRef,
    insightRefreshKeyRef, activeStreamAbortRef, didInitialChatSelectionRef, hasConversation,
    hasConversationRef, renameTarget, setRenameTarget, renameTitle, setRenameTitle,
    deleteTarget, setDeleteTarget, chatDialogRef, chatDialogOpenerRef, chatNotice,
    setChatNotice, saveLimitNotice, scrollRevision, chatStatus, setChatStatus, cooldownUntil,
    setCooldownUntil, cooldownSeconds, setCooldownSeconds, isMountedRef, userCancelledRef,
    streamStalledRef, slowTimerRef, streamDeliveredRef, cooldownUntilRef, chatRequestKeyRef,
    sendPromptRef, setActiveChat, setTrackedMessages, updateTrackedMessages, setMessageNode,
    requestScrollToBottom, scrollChatToBottom, cancelAssistantTyping, cancelInFlightStream,
    openChat,
  } as const
}
