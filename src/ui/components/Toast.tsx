/**
 * The toast messages: `ToastProvider` and `useToast()`.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

import { useTheme } from "../theme/index.js";
import type { Tone } from "./display.js";
import { ComponentStyles } from "./styles.js";

/** The data of one toast. */
export interface ToastOptions {
  /** The bold first line. */
  title?: ReactNode;
  /** The message text. */
  description?: ReactNode;
  /** The colour of the toast. The default is `"primary"`. */
  tone?: Tone;
  /**
   * The time in milliseconds before the toast closes. The default is 4000. Use
   * `0` to keep the toast until the user closes it.
   */
  duration?: number;
}

/** The value that `useToast()` returns. */
export interface ToastApi {
  /** Shows a toast and returns its ID. */
  show: (options: ToastOptions) => number;
  /** Closes the toast with this ID. */
  dismiss: (id: number) => void;
}

interface ToastItem extends ToastOptions {
  id: number;
}

const ToastContext = createContext<ToastApi | null>(null);

/** The props of `ToastProvider`. */
export interface ToastProviderProps {
  children?: ReactNode;
}

/**
 * Holds the toasts of its children and shows them in a corner of the page.
 * Put it inside a `ThemeProvider`.
 */
export function ToastProvider({ children }: ToastProviderProps): ReactNode {
  const theme = useTheme();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const current = timers.current;
    return () => {
      for (const timer of current.values()) {
        clearTimeout(timer);
      }
      current.clear();
    };
  }, []);

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer !== undefined) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const show = useCallback(
    (options: ToastOptions) => {
      const id = nextId.current;
      nextId.current += 1;
      setToasts((current) => [...current, { ...options, id }]);
      const duration = options.duration ?? 4000;
      if (duration > 0) {
        timers.current.set(
          id,
          setTimeout(() => {
            dismiss(id);
          }, duration),
        );
      }
      return id;
    },
    [dismiss],
  );

  const api = useMemo<ToastApi>(() => ({ show, dismiss }), [show, dismiss]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      {mounted
        ? createPortal(
            <div data-rapido-theme={theme.mode} style={theme.style}>
              <ComponentStyles />
              <div className="rapido-toasts" role="status" aria-live="polite">
                {toasts.map((toast) => (
                  <div key={toast.id} className="rapido-toast" data-tone={toast.tone ?? "primary"}>
                    <div className="rapido-toast-body">
                      {toast.title === undefined ? null : (
                        <div className="rapido-toast-title">{toast.title}</div>
                      )}
                      {toast.description === undefined ? null : <div>{toast.description}</div>}
                    </div>
                    <button
                      type="button"
                      className="rapido-toast-close"
                      aria-label="Close"
                      onClick={() => {
                        dismiss(toast.id);
                      }}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>,
            document.body,
          )
        : null}
    </ToastContext.Provider>
  );
}

/**
 * Returns the functions that show and close a toast.
 *
 * Call it only inside a `ToastProvider`. Outside a provider, it throws an error.
 */
export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (api === null) {
    throw new Error("useToast() must be called inside a <ToastProvider>.");
  }
  return api;
}
