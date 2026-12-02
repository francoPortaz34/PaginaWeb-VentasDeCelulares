interface EmptyStateProps {
  message: string
}

export function EmptyState({ message }: EmptyStateProps) {
  return (
    <div className="border-line text-fg-muted rounded-xl border border-dashed px-6 py-12 text-center text-sm">
      {message}
    </div>
  )
}
