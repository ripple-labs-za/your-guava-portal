import * as React from 'react'
import { cn } from '@/lib/utils'

function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'skeleton relative overflow-hidden rounded-md bg-border',
        className
      )}
      {...props}
    />
  )
}

export { Skeleton }
