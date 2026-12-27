import "./admin-ui.css";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Icon } from "./Icon.tsx";
import { getMessages } from "./messages.ts";
import type { ToastOptions } from "./types.ts";
import { dismissToast, enqueueToast, toastDuration, type QueuedToast } from "./toast-queue.ts";

export type { ToastOptions };

type ShowToast = (toast: ToastOptions) => void;

const ToastContext = createContext<ShowToast | null>(null);

/**
 * Returns the function that shows a toast. Needs a ToastProvider above.
 * @returns the show function
 */
export function useToast(): ShowToast {
  const show = useContext(ToastContext);
  if (show === null) throw new Error("useToast needs a ToastProvider.");
  return show;
}

/** One toast: closes itself after its duration, paused while hovered or focused. */
function ToastItem({ toast, onDismiss }: { toast: QueuedToast; onDismiss: (id: number) => void }) {
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const isPaused = isHovered || isFocused;
  useEffect(() => {
    if (isPaused) return undefined;
    const timer = setTimeout(() => onDismiss(toast.id), toastDuration(toast));
    return () => clearTimeout(timer);
  }, [isPaused, toast, onDismiss]);
  const tone = toast.tone ?? "neutral";
  return (
    <div className="k-toast" onMouseEnter={() => setIsHovered(true)} onMouseLeave={() => setIsHovered(false)} onFocus={() => setIsFocused(true)} onBlur={() => setIsFocused(false)}>
      {tone === "success" && <span className="k-toast__icon--success"><Icon name="circle-check" /></span>}
      {tone === "danger" && <span className="k-toast__icon--danger"><Icon name="circle-alert" /></span>}
      <span className="k-toast__text">{toast.message}</span>
      {toast.action && (
        <button type="button" className="k-toast__action" onClick={() => { toast.action?.onClick(); onDismiss(toast.id); }}>
          {toast.action.label}
        </button>
      )}
      <button type="button" className="k-toast__close" aria-label={getMessages().close} onClick={() => onDismiss(toast.id)}>
        <Icon name="x" />
      </button>
    </div>
  );
}

/** Hosts the toast stack (bottom right, at most three) and provides `useToast`. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<QueuedToast[]>([]);
  const nextId = useRef(0);
  const show = useCallback<ShowToast>((toast) => {
    nextId.current += 1;
    const id = nextId.current;
    setQueue((current) => enqueueToast(current, { ...toast, id }));
  }, []);
  const dismiss = useCallback((id: number) => setQueue((current) => dismissToast(current, id)), []);
  const value = useMemo(() => show, [show]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="k-toast-stack" role="status" aria-live="polite" style={{ position: "fixed", right: "var(--space-5)", bottom: "var(--space-5)", zIndex: "var(--z-toast)" }}>
        {queue.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}
