/**
 * The form with field validation: `Form` and `FormField`.
 */

import {
  cloneElement,
  createContext,
  useContext,
  useId,
  useState,
  type ComponentPropsWithRef,
  type SubmitEvent,
  type ReactElement,
  type ReactNode,
} from "react";

import { ComponentStyles, cx } from "./styles.js";

/** The text values of a form, by field name. */
export type FormValues = Record<string, string>;

/** The error messages of a form, by field name. A field without a message is valid. */
export type FormErrors = Partial<Record<string, string>>;

const FormErrorsContext = createContext<FormErrors>({});

/** The props of `Form`. Each native `<form>` prop applies too, except `onSubmit`. */
export interface FormProps extends Omit<ComponentPropsWithRef<"form">, "onSubmit"> {
  /**
   * Returns an error message for each field that is not valid. The form calls it
   * at each submit. After the first submit, it calls it at each change too.
   */
  validate?: (values: FormValues) => FormErrors;
  /** The form calls this function on a submit when `validate` returns no error. */
  onSubmit?: (values: FormValues, event: SubmitEvent<HTMLFormElement>) => void;
  /** More error messages, for example from a server. They replace the `validate` messages. */
  errors?: FormErrors;
}

/** Reads the text values of a form. A checked checkbox has the value `"on"`. */
export function readFormValues(form: HTMLFormElement): FormValues {
  const values: FormValues = {};
  for (const [name, value] of new FormData(form).entries()) {
    if (typeof value === "string") {
      values[name] = value;
    }
  }
  return values;
}

function hasErrors(errors: FormErrors): boolean {
  return Object.values(errors).some((message) => message !== undefined && message !== "");
}

/**
 * A themed `<form>` that validates its fields. Put each control in a `FormField`
 * with a `name`. The `FormField` then shows the error message for that name.
 *
 * The form turns off the native browser validation, so `validate` controls each
 * message.
 */
export function Form({
  validate,
  onSubmit,
  errors: externalErrors,
  onChange,
  className,
  children,
  ...rest
}: FormProps): ReactNode {
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const shown = { ...errors, ...externalErrors };

  function check(form: HTMLFormElement): { values: FormValues; errors: FormErrors } {
    const values = readFormValues(form);
    const next = validate === undefined ? {} : validate(values);
    setErrors(next);
    return { values, errors: next };
  }

  return (
    <FormErrorsContext.Provider value={shown}>
      <ComponentStyles />
      <form
        noValidate
        {...rest}
        className={cx("rapido-form", className)}
        onChange={(event) => {
          if (submitted) {
            check(event.currentTarget);
          }
          onChange?.(event);
        }}
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(true);
          const result = check(event.currentTarget);
          if (hasErrors(result.errors)) {
            const first = Object.keys(result.errors).find(
              (name) => (result.errors[name] ?? "") !== "",
            );
            const element = first === undefined ? null : event.currentTarget.elements.namedItem(first);
            if (element instanceof HTMLElement) {
              element.focus();
            }
            return;
          }
          onSubmit?.(result.values, event);
        }}
      >
        {children}
      </form>
    </FormErrorsContext.Provider>
  );
}

/** The props that `FormField` gives to its control. */
export interface FormFieldControlProps {
  id?: string;
  name?: string;
  required?: boolean;
  invalid?: boolean;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}

/** The props of `FormField`. */
export interface FormFieldProps {
  /** The text of the label. */
  label: ReactNode;
  /** The name of the control. The field reads the error for this name from the `Form`. */
  name?: string;
  /** A help text under the control. */
  hint?: ReactNode;
  /** The error message. It replaces the message from the `Form`. */
  error?: string;
  /** If true, the label shows a mark, and the control gets `required`. */
  required?: boolean;
  /**
   * One control, for example an `Input`, a `Select` or a `Textarea`. A native
   * element, for example `<input>`, works too.
   */
  children: ReactElement<FormFieldControlProps>;
  className?: string;
}

/**
 * A label, a control, a hint and an error message. The field connects the label
 * and the messages to the control through `id` and `aria-describedby`.
 */
export function FormField({
  label,
  name,
  hint,
  error,
  required,
  children,
  className,
}: FormFieldProps): ReactNode {
  const formErrors = useContext(FormErrorsContext);
  const baseId = useId();
  const controlId = children.props.id ?? `${baseId}-control`;
  const hintId = `${baseId}-hint`;
  const errorId = `${baseId}-error`;
  const message = error ?? (name === undefined ? undefined : formErrors[name]);
  const invalid = message !== undefined && message !== "";

  const describedBy = [
    children.props["aria-describedby"],
    hint === undefined ? undefined : hintId,
    invalid ? errorId : undefined,
  ].filter((value) => value !== undefined);

  // A native element, for example `<input>`, does not know the `invalid` prop.
  const controlProps: FormFieldControlProps =
    typeof children.type === "string"
      ? { id: controlId, "aria-invalid": invalid }
      : { id: controlId, invalid };
  const controlName = children.props.name ?? name;
  if (controlName !== undefined) {
    controlProps.name = controlName;
  }
  if (required === true) {
    controlProps.required = true;
  }
  if (describedBy.length > 0) {
    controlProps["aria-describedby"] = describedBy.join(" ");
  }

  return (
    <div className={cx("rapido-field", className)}>
      <ComponentStyles />
      <label className="rapido-field-label" htmlFor={controlId}>
        {label}
        {required === true ? (
          <span className="rapido-field-required" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      {cloneElement(children, controlProps)}
      {hint === undefined ? null : (
        <span id={hintId} className="rapido-field-hint">
          {hint}
        </span>
      )}
      {invalid ? (
        <span id={errorId} className="rapido-field-error" role="alert">
          {message}
        </span>
      ) : null}
    </div>
  );
}
