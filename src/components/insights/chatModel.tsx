import { type ChatFailure, type ChatFailureKind } from '@/lib/chatFailure'
import { type GuavaCreditSnapshot } from '@/lib/creditEvents'
import { secureRandomId } from '@/lib/idempotency'
import { type InsightCacheStatus } from '@/lib/insightRefresh'
import { readScopedStorage } from '@/lib/chatStorage'

export interface Insight {
  id: string
  text: string
  generatedAt: string | null
}

export interface InsightReadResponse {
  success: boolean
  insights: string[]
  generatedAt: string | null
  requiresRefresh: boolean
  cacheStatus: InsightCacheStatus
}

export interface InsightRefreshResponse extends Omit<InsightReadResponse, 'cacheStatus'> {
  cacheStatus?: InsightCacheStatus
  insufficientData?: boolean
  guavaCredits?: GuavaCreditSnapshot
  aiCredits?: GuavaCreditSnapshot
  meta?: { replayed?: boolean; coalesced?: boolean }
}

// Every Ask Guava answer is a metered spend, so a failed turn has to say which
// kind of failure it was. The backend already separates these: 402 out of
// credits, 403 CREDIT_SPEND_FORBIDDEN, 429 AI_RATE_LIMITED. Collapsing them
// into one "try again" told an owner with no credits to do the one thing that
// cannot work.
export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  slow?: boolean
  pending?: boolean
  failure?: ChatFailure
}

export interface ChatContextStats {
  transactionCount: number
  locations: number
  topItems: number
  forecasts: number
  contextWindow?: string
}

export interface InsightChat {
  _id: string
  title: string
  messages: ChatMessage[]
  contextStats?: ChatContextStats | null
  archived: boolean
  updatedAt: string
  createdAt: string
  saveLimitReached?: boolean
}

export interface AssistantTypingState {
  target: string
  displayed: string
  finishing: boolean
  rafId: number | null
  lastFrameAt: number | null
}

export const EMPTY_ANSWER = 'I could not generate an answer.'
// Only a failure that could plausibly succeed on a second attempt earns the
// non-streaming fallback, because that fallback is a second billable request.
export const STILL_WORKING_AFTER_MS = 8_000
export const STREAM_IDLE_TIMEOUT_MS = 45_000

export const RECOVERABLE_FAILURES = new Set<ChatFailureKind>(['offline', 'transient'])

export const QUICK_PROMPTS = [
  'What should I prepare more of tomorrow?',
  'Which items are underperforming and why?',
  'Where are my busiest trading windows?',
  'What changed in the last 30 days?',
]

export const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  content: 'Ask me about your sales, items, forecasts, trading hours, locations, or recent transaction patterns.',
}

export function withMessageIds(chat: Omit<InsightChat, 'messages'> & { messages?: Array<Partial<ChatMessage>> }): InsightChat {
  return {
    ...chat,
    messages: (chat.messages || [])
      .filter((message) =>
        message &&
        (message.role === 'user' || message.role === 'assistant') &&
        typeof message.content === 'string'
      )
      .map((message, index) => ({
        id: message.id || `${chat._id}-${index}`,
        role: message.role as 'user' | 'assistant',
        content: message.content || '',
        pending: false,
      })),
  }
}

export function messagesForApi(messages: ChatMessage[]) {
  return messages
    .filter((message) => message.id !== 'welcome' && message.content.trim())
    .map(({ role, content }) => ({ role, content }))
}

export function titleFromMessages(messages: ChatMessage[]) {
  const firstUserMessage = messages.find((message) => message.role === 'user')?.content || ''
  const normalized = firstUserMessage.replace(/\s+/g, ' ').trim()
  return normalized ? normalized.slice(0, 60) : 'New chat'
}

export function sortChats(chats: InsightChat[]) {
  return chats
    .slice()
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
}

export function mergeChats(primary: InsightChat[], fallback: InsightChat[]) {
  const byId = new Map<string, InsightChat>()
  fallback.forEach((chat) => byId.set(chat._id, chat))
  primary.forEach((chat) => {
    const cached = byId.get(chat._id)
    byId.set(chat._id, {
      ...cached,
      ...chat,
      messages: chat.messages.length > 0 ? chat.messages : cached?.messages || [],
    })
  })
  return sortChats(Array.from(byId.values()))
}

export function loadLocalChatList(storageKey?: string, scopeId?: string) {
  if (!storageKey || !scopeId) return []
  const stored = readScopedStorage<{ chats?: InsightChat[] }>(storageKey, scopeId)
  if (!Array.isArray(stored?.chats)) return []
  return stored.chats.map(withMessageIds)
}

export function loadCurrentChat(storageKey?: string, scopeId?: string) {
  if (!storageKey || !scopeId) return null
  return readScopedStorage<{
    activeChatId?: string | null
    messages?: ChatMessage[]
    contextStats?: ChatContextStats | null
  }>(storageKey, scopeId)
}

export function isLocalChat(chatId: string | null) {
  return Boolean(chatId?.startsWith('local-'))
}

export function createLocalChat(messages: ChatMessage[], stats: ChatContextStats | null = null): InsightChat {
  const now = new Date().toISOString()
  const id = `local-${Date.now()}`
  return {
    _id: id,
    title: titleFromMessages(messages),
    messages: messages.filter((message) => message.id !== 'welcome').map((message, index) => ({
      ...message,
      id: message.id || `${id}-${index}`,
      pending: false,
    })),
    contextStats: stats,
    archived: false,
    createdAt: now,
    updatedAt: now,
  }
}

export function timeAgo(isoDate: string) {
  const diff = Math.floor((Date.now() - new Date(isoDate).getTime()) / 60000)
  if (diff < 1) return 'just now'
  if (diff < 60) return `${diff} minute${diff === 1 ? '' : 's'} ago`
  const hours = Math.floor(diff / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`
  // Past a week "504 hours ago" is unreadable, and the chat list is the only
  // way to find an older thread by when it happened.
  return new Date(isoDate).toLocaleDateString('en-ZA', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Africa/Johannesburg',
  })
}

export function createInsightRefreshKey() {
  const entropy = secureRandomId()
  return `insight-refresh-${Date.now()}-${entropy}`.slice(0, 160)
}

export function createChatRequestKey() {
  const entropy = secureRandomId()
  return `ask-guava-${Date.now()}-${entropy}`.slice(0, 160)
}

// The old badge claimed a meaning ("Watch", "Tip") derived from nothing but the
// insight's position in the array, so a growth insight in slot 2 was presented
// as a warning. The model does not return a category, so none is shown.
