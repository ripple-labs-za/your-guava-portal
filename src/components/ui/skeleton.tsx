import * as React from 'react'
import { cn } from '@/lib/utils'

function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-md bg-border animate-[skeleton-shimmer_1.5s_infinite_linear]',
        className
      )}
      style={{
        backgroundImage: 'linear-gradient(90deg, var(--color-border) 0%, var(--color-rule) 50%, var(--color-border) 100%)',
        backgroundSize: '200% 100%',
      }}
      {...props}
    />
  )
}

export { Skeleton }
