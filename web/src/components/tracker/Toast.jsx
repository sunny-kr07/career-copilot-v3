import { useEffect, useState } from "react";
import { X } from "lucide-react";

/**
 * Accessible toast banner with optional Undo button.
 * Stays open while hovered or focused; announced politely via role="status".
 */
export function Toast({ toast, onDismiss }) {
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!toast || paused) return undefined;
    const ms = toast.duration ?? (toast.onUndo ? 8000 : 4500);
    const id = setTimeout(() => onDismiss?.(), ms);
    return () => clearTimeout(id);
  }, [toast, paused, onDismiss]);

  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="fixed bottom-20 left-1/2 z-[70] flex max-w-[min(92vw,440px)] -translate-x-1/2 items-center gap-3 rounded-[12px] bg-[#2B241D] px-4 py-2.5 text-[14px] text-[#FBF8F3] lg:bottom-6"
      style={{ boxShadow: "0 18px 50px -20px rgb(43 36 29 / 0.35)" }}
    >
      <span className="min-w-0 flex-1">{toast.message}</span>
      {toast.onUndo && (
        <button
          type="button"
          onClick={async () => {
            await toast.onUndo();
            onDismiss?.();
          }}
          className="shrink-0 rounded-[8px] bg-white/15 px-2.5 py-1 text-[13px] font-semibold text-white outline-none transition-colors hover:bg-white/25 focus-visible:ring-2 focus-visible:ring-white"
        >
          Undo
        </button>
      )}
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={onDismiss}
        className="shrink-0 rounded-[6px] p-1 text-white/75 outline-none hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}
