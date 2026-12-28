/** Shown where a page's data would be when loading it failed. */
export default function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
      <span>Could not load: {message}</span>
      <button onClick={onRetry} className="ml-auto rounded-lg border border-rose-500/30 px-3 py-1 text-xs font-semibold hover:bg-rose-500/20">
        Retry
      </button>
    </div>
  );
}
