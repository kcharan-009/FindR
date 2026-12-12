export default function Loading() {
  return (
    <div className="grid min-h-screen place-items-center bg-ink" role="status" aria-live="polite">
      <span className="size-6 animate-spin rounded-full border-2 border-line-strong border-t-brass" />
      <span className="sr-only">Loading</span>
    </div>
  );
}
