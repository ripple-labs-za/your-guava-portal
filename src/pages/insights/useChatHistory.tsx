import { savedChatFailureNotice } from '@/lib/chatFailure'
import { type FormEvent } from 'react'
import api from '@/lib/api'
import { type ChatMessage, type ChatContextStats, type InsightChat, WELCOME_MESSAGE, withMessageIds, messagesForApi, titleFromMessages, sortChats, isLocalChat, createLocalChat } from '@/components/insights/chatModel'
import { useAnswerStream } from '@/pages/insights/useAnswerStream'

export function useChatHistory() {
  const state = useAnswerStream()
  const {
    setInput, setChats, contextStats, setContextStats, scrollToBottomBehaviorRef,
    activeChatIdRef, messagesRef, contextStatsRef, didInitialChatSelectionRef,
    hasConversationRef, renameTarget, setRenameTarget, renameTitle, setRenameTitle,
    deleteTarget, setDeleteTarget, chatDialogOpenerRef, setChatNotice, setActiveChat,
    setTrackedMessages, cancelAssistantTyping, cancelInFlightStream,
  } = state
  const saveChat = async (
    chatId: string | null,
    chatMessages: ChatMessage[],
    stats: ChatContextStats | null = contextStats
  ) => {
    if (!chatId || chatMessages.some((message) => message.failure)) return

    if (isLocalChat(chatId)) {
      setChats((current) =>
        sortChats(
          current.map((chat) =>
            chat._id === chatId
              ? {
                  ...chat,
                  messages: chatMessages
                    .filter((message) => message.id !== 'welcome')
                    .map((message) => ({ ...message, pending: false })),
                  contextStats: stats,
                  updatedAt: new Date().toISOString(),
                }
              : chat
          )
        )
      )
      return
    }

    const payload = {
      // Titles are chosen on creation or rename; saving another turn must preserve them.
      messages: messagesForApi(chatMessages).slice(-80),
      contextStats: stats || undefined,
    }

    try {
      const { data } = await api.patch(`/insight-chats/${chatId}`, payload)
      const updatedChat = withMessageIds(data.chat)
      setChats((current) =>
        sortChats([updatedChat, ...current.filter((chat) => chat._id !== updatedChat._id)])
      )
    } catch (error) {
      // Replacing the server chat with a local clone forked the conversation:
      // the user kept talking into a copy that only ever existed in this
      // browser, while the untouched server row reappeared, stale, at the next
      // load. The server chat stays; only the save is reported as failed.
      setChatNotice(savedChatFailureNotice(error) ?? 'Could not save this chat to your account. It is kept on this device for now.')
    }
  }

  const ensureActiveChat = async (chatMessages: ChatMessage[]) => {
    if (activeChatIdRef.current) return activeChatIdRef.current

    try {
      const { data } = await api.post('/insight-chats', {
        title: titleFromMessages(chatMessages),
        messages: messagesForApi(chatMessages).slice(-80),
        contextStats: contextStats || undefined,
      })
      const createdChat = withMessageIds(data.chat)
      setChats((current) => sortChats([createdChat, ...current.filter((chat) => chat._id !== createdChat._id)]))
      setActiveChat(createdChat._id)
      return createdChat._id
    } catch (error) {
      const notice = savedChatFailureNotice(error)
      if (notice) { setChatNotice(notice); throw error }
      const localChat = createLocalChat(chatMessages, contextStats)
      const response = (error as { response?: { status?: number; data?: { details?: { code?: string } } } })?.response
      if (response?.status === 409 && response.data?.details?.code === 'INSIGHT_CHAT_LIMIT_REACHED') {
        localChat.saveLimitReached = true
      }
      setChats((current) => sortChats([localChat, ...current.filter((chat) => chat._id !== localChat._id)]))
      setActiveChat(localChat._id)
      return localChat._id
    }
  }

  const preserveCurrentChat = async () => {
    if (!hasConversationRef.current) return

    const currentMessages = messagesRef.current.filter((message) => message.id !== 'welcome')
    if (currentMessages.length === 0) return

    if (activeChatIdRef.current) {
      await saveChat(activeChatIdRef.current, currentMessages, contextStatsRef.current)
      return
    }

    const localChat = createLocalChat(currentMessages, contextStatsRef.current)
    setChats((current) => sortChats([localChat, ...current.filter((chat) => chat._id !== localChat._id)]))
  }

  const resetDraftChat = () => {
    cancelInFlightStream()
    cancelAssistantTyping()
    setActiveChat(null)
    setTrackedMessages([WELCOME_MESSAGE])
    setContextStats(null)
    setInput('')
    scrollToBottomBehaviorRef.current = null
  }

  const startNewChat = async ({ preserve = true }: { preserve?: boolean } = {}) => {
    if (preserve) await preserveCurrentChat()
    didInitialChatSelectionRef.current = true
    resetDraftChat()
  }

  const requestRenameChat = (chat: InsightChat) => {
    chatDialogOpenerRef.current = document.activeElement as HTMLElement | null
    setRenameTarget(chat)
    setRenameTitle(chat.title)
  }

  const confirmRenameChat = async (event: FormEvent) => {
    event.preventDefault()
    const chat = renameTarget
    const title = renameTitle.trim()
    if (!chat || !title) return

    setRenameTarget(null)
    setRenameTitle('')

    if (isLocalChat(chat._id)) {
      setChats((current) =>
        current.map((item) => (item._id === chat._id ? { ...item, title } : item))
      )
      setChatNotice('Chat renamed.')
      return
    }

    try {
      const { data } = await api.patch(`/insight-chats/${chat._id}`, { title })
      const updatedChat = withMessageIds(data.chat)
      setChats((current) => current.map((item) => (item._id === updatedChat._id ? updatedChat : item)))
      if (activeChatIdRef.current === updatedChat._id) {
        setActiveChat(updatedChat._id)
      }
      setChatNotice('Chat renamed.')
    } catch (error) {
      setChatNotice(savedChatFailureNotice(error) ?? 'Could not rename this chat. Please try again.')
    }
  }

  const archiveChat = async (chat: InsightChat, archived: boolean) => {
    if (isLocalChat(chat._id)) {
      setChats((current) =>
        current.map((item) => (item._id === chat._id ? { ...item, archived } : item))
      )
      if (archived && activeChatIdRef.current === chat._id) startNewChat({ preserve: false })
      return
    }

    try {
      const { data } = await api.patch(`/insight-chats/${chat._id}`, { archived })
      const updatedChat = withMessageIds(data.chat)
      setChats((current) => current.map((item) => (item._id === updatedChat._id ? updatedChat : item)))
      if (archived && activeChatIdRef.current === chat._id) startNewChat({ preserve: false })
    } catch (error) {
      setChatNotice(savedChatFailureNotice(error) ?? `Could not ${archived ? 'archive' : 'restore'} this chat. Please try again.`)
    }
  }

  const requestDeleteChat = (chat: InsightChat) => {
    chatDialogOpenerRef.current = document.activeElement as HTMLElement | null
    setDeleteTarget(chat)
  }

  const confirmDeleteChat = async () => {
    const chat = deleteTarget
    if (!chat) return

    setDeleteTarget(null)

    if (!isLocalChat(chat._id)) {
      try {
        await api.delete(`/insight-chats/${chat._id}`)
      } catch (error) {
        setChatNotice(savedChatFailureNotice(error) ?? `Could not delete ${chat.title}. Please try again.`)
        return
      }
    }

    setChats((current) => current.filter((item) => item._id !== chat._id))
    if (activeChatIdRef.current === chat._id) startNewChat({ preserve: false })
    setChatNotice(`Deleted "${chat.title}".`)
  }

  return {
    ...state, saveChat, ensureActiveChat, startNewChat, requestRenameChat, confirmRenameChat,
    archiveChat, requestDeleteChat, confirmDeleteChat,
  } as const
}
