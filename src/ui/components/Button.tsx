/**
 * The button component.
 */

import type { ComponentPropsWithRef, ReactNode } from "react";

import { ComponentStyles, cx } from "./styles.js";

/** The visual style of a button. */
export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

/** The size of a button or a control. */
export type ControlSize = "sm" | "md" | "lg";

/** The props of `Button`. Each native `<button>` prop applies too. */
export interface ButtonProps extends ComponentPropsWithRef<"button"> {
  /** The visual style. The default is `"primary"`. */
  variant?: ButtonVariant;
  /** The size. The default is `"md"`. */
  size?: ControlSize;
}

/**
 * A themed `<button>`. The default `type` is `"button"`, so a button in a form
 * does not submit the form. Set `type="submit"` for a submit button.
 */
export function Button({
  variant = "primary",
  size = "md",
  type = "button",
  className,
  ...rest
}: ButtonProps): ReactNode {
  return (
    <>
      <ComponentStyles />
      <button
        {...rest}
        type={type}
        className={cx("rapido-button", className)}
        data-variant={variant}
        data-size={size}
      />
    </>
  );
}
