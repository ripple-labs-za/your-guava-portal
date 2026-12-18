import { Trash2 } from '@/components/ui/glyphs'
import { AppLayout } from '@/components/layout/AppLayout'
import { Button } from '@/components/ui/button'
import { ChatHistoryPanel } from '@/components/insights/ChatHistoryPanel'
import { useAskGuava } from '@/pages/insights/useAskGuava'
import { Conversation } from '@/pages/insights/Conversation'
import { AutoAnalysis } from '@/pages/insights/AutoAnalysis'

export default function Insights() {
  const model = useAskGuava()
  const {
    isChatLoading, chats, activeChatId, isChatsLoading, hasMoreChats, renameTarget,
    setRenameTarget, renameTitle, setRenameTitle, deleteTarget, setDeleteTarget, chatDialogRef,
    chatNotice, saveLimitNotice, openChat, loadMoreChats, startNewChat, requestRenameChat,
    confirmRenameChat, archiveChat, requestDeleteChat, confirmDeleteChat,
  } = model

  return (
    <>
      <AppLayout title="Ask Guava">
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px] xl:h-[calc(100dvh-140px)] 2xl:min-h-0">
          <Conversation model={model} />

          <div className="flex min-h-0 flex-col gap-5 2xl:h-full">
            <ChatHistoryPanel
              chats={chats}
              activeChatId={activeChatId}
              isLoading={isChatsLoading}
              isBusy={isChatLoading}
              hasMore={hasMoreChats}
              notice={chatNotice || saveLimitNotice}
              noticeTone={!chatNotice && saveLimitNotice ? 'warning' : 'info'}
              onNewChat={startNewChat}
              onLoadMore={loadMoreChats}
              onSelectChat={openChat}
              onRenameChat={requestRenameChat}
              onArchiveChat={archiveChat}
              onDeleteChat={requestDeleteChat}
            />

            <AutoAnalysis model={model} />
          </div>
        </div>
      </AppLayout>

      {renameTarget && (
        <div
          ref={chatDialogRef}
          className="fixed inset-0 z-50 flex items-center justify-center bg-dim px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="rename-chat-title"
        >
          <form
            onSubmit={confirmRenameChat}
            className="w-full max-w-md rounded-2xl border border-border bg-surface-2 p-5"
          >
            <div className="mb-4">
              <h2 id="rename-chat-title" className="text-lg font-semibold text-text">Rename chat</h2>
              <p className="mt-1 text-sm text-muted">Give this conversation a clearer name.</p>
            </div>
            <input
              value={renameTitle}
              onChange={(event) => setRenameTitle(event.target.value)}
              className="w-full rounded-xl border border-border bg-canvas px-3 py-2.5 text-sm text-text outline-none transition-colors placeholder:text-muted focus:border-guava-green"
              aria-label="Chat name"
            />
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setRenameTarget(null)
                  setRenameTitle('')
                }}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={!renameTitle.trim()}>
                Save
              </Button>
            </div>
          </form>
        </div>
      )}

      {deleteTarget && (
        <div
          ref={chatDialogRef}
          className="fixed inset-0 z-50 flex items-center justify-center bg-dim px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-chat-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface-2 p-5">
            <div className="mb-5 flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center text-guava-red-text">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h2 id="delete-chat-title" className="text-lg font-semibold text-text">Delete chat?</h2>
                <p className="mt-1 text-sm leading-relaxed text-muted">
                  Delete "{deleteTarget.title}"? This cannot be undone.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button type="button" onClick={confirmDeleteChat} className="bg-guava-red hover:bg-guava-red/90">
                Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
