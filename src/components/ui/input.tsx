import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from "react";

interface FieldWrapperProps {
  id: string;
  label?: string;
  helperText?: string;
  error?: string;
  helperId: string;
  errorId: string;
  children: ReactNode;
}

function FieldWrapper({
  id,
  label,
  helperText,
  error,
  helperId,
  errorId,
  children,
}: FieldWrapperProps) {
  return (
    <div className="space-y-1.5">
      {label ? (
        <label
          htmlFor={id}
          className="block text-[13px] font-semibold tracking-[0.02em] text-primary"
        >
          {label}
        </label>
      ) : null}
      {children}
      {error ? (
        <p id={errorId} className="text-[13px] font-medium text-error">
          {error}
        </p>
      ) : helperText ? (
        <p id={helperId} className="text-[13px] text-secondary">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}

const CONTROL_BASE_CLASSES =
  "w-full rounded-sm border bg-surface px-4 py-2 text-base leading-[1.6] text-on-surface placeholder:text-secondary/70 focus:outline-none focus:ring-1";

function getControlClasses(hasError: boolean, extraClasses: string): string {
  const stateClasses = hasError
    ? "border-error focus:border-error focus:ring-error"
    : "border-outline focus:border-tertiary focus:ring-tertiary";
  return [CONTROL_BASE_CLASSES, stateClasses, extraClasses].filter(Boolean).join(" ");
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
}

/**
 * Single-line form input primitive enforcing 44px minimum height and accessible labels.
 */
export function Input({ id, label, helperText, error, className = "", ...props }: InputProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const helperId = `${fieldId}-helper`;
  const errorId = `${fieldId}-error`;
  const describedBy = error ? errorId : helperText ? helperId : undefined;

  return (
    <FieldWrapper
      id={fieldId}
      label={label}
      helperText={helperText}
      error={error}
      helperId={helperId}
      errorId={errorId}
    >
      <input
        id={fieldId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={getControlClasses(Boolean(error), `min-h-[44px] ${className}`)}
        {...props}
      />
    </FieldWrapper>
  );
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  helperText?: string;
  error?: string;
}

/**
 * Multi-line form textarea primitive matching DESIGN.md input tokens.
 */
export function Textarea({
  id,
  label,
  helperText,
  error,
  rows = 3,
  className = "",
  ...props
}: TextareaProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const helperId = `${fieldId}-helper`;
  const errorId = `${fieldId}-error`;
  const describedBy = error ? errorId : helperText ? helperId : undefined;

  return (
    <FieldWrapper
      id={fieldId}
      label={label}
      helperText={helperText}
      error={error}
      helperId={helperId}
      errorId={errorId}
    >
      <textarea
        id={fieldId}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={getControlClasses(Boolean(error), `min-h-[88px] ${className}`)}
        {...props}
      />
    </FieldWrapper>
  );
}
