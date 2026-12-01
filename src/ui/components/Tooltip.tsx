/**
 * The tooltip.
 */

import {
  cloneElement,
  isValidElement,
  useId,
  useState,
  type ReactNode,
} from "react";

import { ComponentStyles } from "./styles.js";

/** The props of `Tooltip`. */
export interface TooltipProps {
  /** The text of the tooltip. */
  content: ReactNode;
  /** The side of the anchor where the tooltip shows. The default is `"top"`. */
  placement?: "top" | "bottom";
  /**
   * The anchor. If it is one element, the tooltip adds `aria-describedby` to it.
   * Use an element that can take the focus, for example a button.
   */
  children: ReactNode;
}

/** Shows a short text when the pointer is on the anchor or the anchor has the focus. */
export function Tooltip({ content, placement = "top", children }: TooltipProps): ReactNode {
  const id = useId();
  const [open, setOpen] = useState(false);
  let anchor = children;
  if (isValidElement<{ "aria-describedby"?: string }>(children)) {
    const describedBy = [children.props["aria-describedby"], id].filter(Boolean).join(" ");
    anchor = cloneElement(children, { "aria-describedby": describedBy });
  }

  function show(): void {
    setOpen(true);
  }
  function hide(): void {
    setOpen(false);
  }

  return (
    <>
      <ComponentStyles />
      <span
        className="rapido-tooltip-anchor"
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            hide();
          }
        }}
      >
        {anchor}
        <span
          id={id}
          role="tooltip"
          className="rapido-tooltip"
          data-placement={placement}
          hidden={!open}
        >
          {content}
        </span>
      </span>
    </>
  );
}
