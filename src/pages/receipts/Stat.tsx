

export function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-sheet border border-border rounded-lg p-3 text-center">
      <p className="text-text text-xl font-bold">{value}</p>
      <p className="text-muted text-xs">{label}</p>
    </div>
  )
}
