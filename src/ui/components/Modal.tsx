/**
 * The modal dialog.
 */

import { useEffect, useId, useRef, type ComponentPropsWithRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { useTheme } from "../theme/index.js";
import { ComponentStyles, cx } from "./styles.js";

/** The props of `Modal`. Each native `<div>` prop applies to the dialog box, except `title`. */
export interface ModalProps extends Omit<ComponentPropsWithRef<"div">, "title"> {
  /** If true, the modal shows. */
  open: boolean;
  /** The modal calls this function on Escape, on a click on the overlay, or on a close button. */
  onClose: () => void;
  /** The heading of the dialog. It also names the dialog for screen readers. */
  title?: ReactNode;
  /** The content at the bottom of the dialog, for example the action buttons. */
  footer?: ReactNode;
  /** If false, a click on the overlay does not close the modal. The default is true. */
  closeOnOverlayClick?: boolean;
}

/**
 * A dialog over the page. It renders into `document.body` and copies the theme
 * from the nearest `ThemeProvider`.
 *
 * When the modal opens, it moves the focus into the dialog. When it closes, it
 * gives the focus back to the element that had it before.
 */
export function Modal({
  open,
  onClose,
  title,
  footer,
  closeOnOverlayClick = true,
  className,
  children,
  ...rest
}: ModalProps): ReactNode {
  const theme = useTheme();
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const previous = document.activeElement;
    dialogRef.current?.focus();
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        onCloseRef.current();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      if (previous instanceof HTMLElement) {
        previous.focus();
      }
    };
  }, [open]);

  if (!open || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div data-rapido-theme={theme.mode} style={theme.style}>
      <ComponentStyles />
      <div
        className="rapido-overlay"
        onMouseDown={(event) => {
          if (closeOnOverlayClick && event.target === event.currentTarget) {
            onClose();
          }
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={title === undefined ? undefined : titleId}
          tabIndex={-1}
          {...rest}
          ref={dialogRef}
          className={cx("rapido-modal", className)}
        >
          {title === undefined ? null : (
            <h2 id={titleId} className="rapido-modal-title">
              {title}
            </h2>
          )}
          {children}
          {footer === undefined ? null : <div className="rapido-modal-footer">{footer}</div>}
        </div>
      </div>
    </div>,
    document.body,
  );
}
