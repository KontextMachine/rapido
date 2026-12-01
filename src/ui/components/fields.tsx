/**
 * The form controls: text input, text area, select, checkbox and switch.
 */

import type { ComponentPropsWithRef, ReactNode } from "react";

import { ComponentStyles, cx } from "./styles.js";

/** The props of `Input`. Each native `<input>` prop applies too. */
export interface InputProps extends ComponentPropsWithRef<"input"> {
  /** If true, the input shows the error style and sets `aria-invalid`. */
  invalid?: boolean;
}

/** A themed text `<input>`. */
export function Input({ invalid, className, ...rest }: InputProps): ReactNode {
  return (
    <>
      <ComponentStyles />
      <input
        aria-invalid={invalid === true ? true : undefined}
        {...rest}
        className={cx("rapido-input", className)}
      />
    </>
  );
}

/** The props of `Textarea`. Each native `<textarea>` prop applies too. */
export interface TextareaProps extends ComponentPropsWithRef<"textarea"> {
  /** If true, the text area shows the error style and sets `aria-invalid`. */
  invalid?: boolean;
}

/** A themed `<textarea>`. */
export function Textarea({ invalid, className, ...rest }: TextareaProps): ReactNode {
  return (
    <>
      <ComponentStyles />
      <textarea
        aria-invalid={invalid === true ? true : undefined}
        {...rest}
        className={cx("rapido-input", className)}
      />
    </>
  );
}

/** One option of a `Select`. */
export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

/** The props of `Select`. Each native `<select>` prop applies too. */
export interface SelectProps extends ComponentPropsWithRef<"select"> {
  /** The options. If you give `children` as well, the children come after them. */
  options?: readonly (SelectOption | string)[];
  /** If set, the select shows this text as a first option with an empty value. */
  placeholder?: string;
  /** If true, the select shows the error style and sets `aria-invalid`. */
  invalid?: boolean;
}

/** A themed `<select>`. */
export function Select({
  options = [],
  placeholder,
  invalid,
  className,
  children,
  ...rest
}: SelectProps): ReactNode {
  return (
    <>
      <ComponentStyles />
      <select
        aria-invalid={invalid === true ? true : undefined}
        {...rest}
        className={cx("rapido-input", className)}
      >
        {placeholder === undefined ? null : (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((option) => {
          const item = typeof option === "string" ? { value: option, label: option } : option;
          return (
            <option key={item.value} value={item.value} disabled={item.disabled}>
              {item.label}
            </option>
          );
        })}
        {children}
      </select>
    </>
  );
}

/** The props of `Checkbox`. Each native `<input>` prop applies too, except `type`. */
export interface CheckboxProps extends Omit<ComponentPropsWithRef<"input">, "type"> {
  /** The text next to the box. The label wraps the input, so a click on it toggles the box. */
  label?: ReactNode;
}

/** A themed checkbox with a label. */
export function Checkbox({ label, className, style, ...rest }: CheckboxProps): ReactNode {
  return (
    <>
      <ComponentStyles />
      <label className={cx("rapido-check", className)} style={style}>
        <input {...rest} type="checkbox" />
        {label === undefined ? null : <span>{label}</span>}
      </label>
    </>
  );
}

/** The props of `Switch`. Each native `<input>` prop applies too, except `type`. */
export interface SwitchProps extends Omit<ComponentPropsWithRef<"input">, "type"> {
  /** The text next to the switch. */
  label?: ReactNode;
}

/**
 * A themed on/off switch. It is a checkbox with `role="switch"`, so it works
 * with `checked`, `defaultChecked` and `onChange` as a checkbox does.
 */
export function Switch({ label, className, style, ...rest }: SwitchProps): ReactNode {
  return (
    <>
      <ComponentStyles />
      <label className={cx("rapido-check rapido-switch", className)} style={style}>
        <input {...rest} type="checkbox" role="switch" />
        <span className="rapido-switch-track" aria-hidden="true" />
        {label === undefined ? null : <span>{label}</span>}
      </label>
    </>
  );
}
