/** Retry just the failed read without discarding filters or reloading the page. */
export default function Retry({ children, onRetry }: { children: string; onRetry: () => void }) {
  return (
    <div className="col-span-full text-center rounded-xl p-5 bg-white text-gray-900">
      <p role="alert">{children}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-3 px-5 min-h-11 bg-blue-700 text-white rounded-lg"
      >
        Retry
      </button>
    </div>
  );
}
