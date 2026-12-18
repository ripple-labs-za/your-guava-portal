import { ChevronLeft, ChevronRight } from '@/components/ui/glyphs'
import { Button } from '@/components/ui/button'

export function HistoryPagination({
  page,
  pages,
  onPrevious,
  onNext,
}: {
  page: number
  pages: number
  onPrevious: () => void
  onNext: () => void
}) {
  return (
    <div className="flex items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        aria-label="Previous history page"
        onClick={onPrevious}
        disabled={page <= 1}
      >
        <ChevronLeft className="h-4 w-4" />
        Previous
      </Button>
      <Button
        variant="outline"
        size="sm"
        aria-label="Next history page"
        onClick={onNext}
        disabled={page >= pages}
      >
        Next
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  )
}
