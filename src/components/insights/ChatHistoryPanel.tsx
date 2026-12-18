import { Plus, Archive, Trash2, Edit3 } from '@/components/ui/glyphs'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { type InsightChat, timeAgo } from '@/components/insights/chatModel'

export const NOTICE_TONE_CLASS = {
  info: 'border-guava-green/25 bg-guava-green/10 text-guava-green',
  warning: 'border-guava-yellow/25 bg-guava-yellow/10 text-guava-yellow',
} as const

export function ChatHistoryPanel({
  chats,
  activeChatId,
  isLoading,
  isBusy,
  hasMore,
  notice,
  noticeTone = 'info',
  onNewChat,
  onLoadMore,
  onSelectChat,
  onRenameChat,
  onArchiveChat,
  onDeleteChat,
}: {
  chats: InsightChat[]
  activeChatId: string | null
  isLoading: boolean
  isBusy: boolean
  hasMore: boolean
  notice: string | null
  noticeTone?: keyof typeof NOTICE_TONE_CLASS
  onNewChat: () => void
  onLoadMore: () => void | Promise<void>
  onSelectChat: (chat: InsightChat) => void | Promise<void>
  onRenameChat: (chat: InsightChat) => void
  onArchiveChat: (chat: InsightChat, archived: boolean) => void
  onDeleteChat: (chat: InsightChat) => void
}) {
  const activeChats = chats.filter((chat) => !chat.archived)
  const archivedChats = chats.filter((chat) => chat.archived)

  const renderChat = (chat: InsightChat) => (
    <div
      key={chat._id}
      className={cn(
        'group flex items-center gap-2 rounded-lg border px-2 py-2 transition-colors',
        chat._id === activeChatId
          ? 'border-guava-red/35 bg-guava-red/10'
          : 'border-transparent hover:border-border hover:bg-surface-2'
      )}
    >
      <button
        type="button"
        onClick={() => onSelectChat(chat)}
        className="min-w-0 flex-1 text-left disabled:cursor-not-allowed disabled:opacity-50"
        aria-current={chat._id === activeChatId ? 'true' : undefined}
        disabled={isBusy}
        title={isBusy ? 'Finish or stop the current answer before switching chats' : undefined}
      >
        <p className="truncate text-sm font-medium text-text">{chat.title}</p>
        <p className="text-xs text-muted">{timeAgo(chat.updatedAt)}</p>
      </button>
      {/* Naming the chat in each label matters most on Delete: there is no undo,
          and a dozen identical "Delete chat" buttons make a screen-reader user
          count list positions to work out which conversation they are erasing. */}
      <div className="flex shrink-0 items-center gap-1 opacity-70 transition-opacity group-hover:opacity-100">
        <button
          type="button"
          onClick={() => onRenameChat(chat)}
          className="rounded-md p-1.5 text-muted hover:bg-border hover:text-text"
          aria-label={`Rename chat "${chat.title}"`}
        >
          <Edit3 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onArchiveChat(chat, !chat.archived)}
          className="rounded-md p-1.5 text-muted hover:bg-border hover:text-text"
          aria-label={`${chat.archived ? 'Unarchive' : 'Archive'} chat "${chat.title}"`}
        >
          <Archive className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onDeleteChat(chat)}
          className="rounded-md p-1.5 text-muted hover:bg-border hover:text-guava-red-text"
          aria-label={`Delete chat "${chat.title}"`}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )

  return (
    <Card className="flex max-h-70 min-h-55 flex-col overflow-hidden">
      <CardHeader className="shrink-0 pb-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base">Chats</CardTitle>
            <CardDescription>Saved Guava AI conversations.</CardDescription>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => onNewChat()}
            disabled={isBusy}
            title={isBusy ? 'Finish or stop the current answer before starting a new chat' : undefined}
          >
            <Plus className="h-3.5 w-3.5" />
            New
          </Button>
        </div>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 overflow-y-auto space-y-3">
        {notice && (
          <p className={`rounded-lg border px-3 py-2 text-xs ${NOTICE_TONE_CLASS[noticeTone]}`}>
            {notice}
          </p>
        )}
        {isLoading && <Skeleton className="h-10 w-full rounded-lg" />}
        {!isLoading && activeChats.length === 0 && archivedChats.length === 0 && (
          <p className="rounded-lg border border-border px-3 py-3 text-sm text-muted">
            Your saved chats will appear here.
          </p>
        )}
        {activeChats.length > 0 && (
          <div className="space-y-1.5">
            <p className="px-1 text-xs font-medium uppercase tracking-wide text-muted">Recent</p>
            {activeChats.map(renderChat)}
          </div>
        )}
        {archivedChats.length > 0 && (
          <div className="space-y-1.5">
            <p className="px-1 text-xs font-medium uppercase tracking-wide text-muted">Archived</p>
            {archivedChats.map(renderChat)}
          </div>
        )}
        {hasMore && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() => onLoadMore()}
            disabled={isLoading}
          >
            {isLoading ? 'Loading...' : 'Load older chats'}
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
