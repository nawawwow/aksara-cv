"use client";

import {
  useLayoutEffect,
  useRef,
  type InputHTMLAttributes,
  type Ref,
  type TextareaHTMLAttributes,
} from "react";

export interface InlineTextProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "onChange" | "value"
> {
  value: string;
  onChange: (value: string) => void;
  label: string;
  inputRef?: Ref<HTMLInputElement>;
}

/**
 * Transparent single-line inline document field with zero vertical padding so editor height matches print 1:1.
 */
export function InlineText({
  value,
  onChange,
  label,
  className = "",
  inputRef,
  ...rest
}: InlineTextProps) {
  return (
    <input
      ref={inputRef}
      type="text"
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`harvard-inline-field min-w-0 px-0.5 py-0 ${className}`}
      {...rest}
    />
  );
}

export interface InlineTextareaProps extends Omit<
  TextareaHTMLAttributes<HTMLTextAreaElement>,
  "onChange" | "value"
> {
  value: string;
  onChange: (value: string) => void;
  label: string;
  textareaRef?: (el: HTMLTextAreaElement | null) => void;
}

/**
 * Auto-growing transparent multiline field with zero vertical padding so paragraphs and bullets match print 1:1.
 */
export function InlineTextarea({
  value,
  onChange,
  label,
  className = "",
  rows = 1,
  textareaRef,
  ...rest
}: InlineTextareaProps) {
  const internalRef = useRef<HTMLTextAreaElement | null>(null);

  useLayoutEffect(() => {
    const el = internalRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={(el) => {
        internalRef.current = el;
        textareaRef?.(el);
      }}
      rows={rows}
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`harvard-inline-field block w-full resize-none overflow-hidden px-0.5 py-0 ${className}`}
      {...rest}
    />
  );
}
