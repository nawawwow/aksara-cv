"use client";

import {
  useLayoutEffect,
  useRef,
  useState,
  type InputHTMLAttributes,
  type KeyboardEvent,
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
 * Transparent single-line inline document field with zero padding so editor geometry matches print 1:1.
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
      className={`harvard-inline-field min-w-0 px-0 py-0 ${className}`}
      {...rest}
    />
  );
}

export interface InlineAutoWidthInputProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "onChange" | "value"
> {
  value: string;
  /** Optional formatted string shown when unfocused (e.g. bare URL without https://). */
  displayValue?: string;
  onChange: (value: string) => void;
  label: string;
  inputClassName?: string;
  containerClassName?: string;
}

/**
 * Mirror-span auto-sizing inline text input whose width matches the exact rendered glyph width
 * of Source Serif 4 (eliminating premature line wraps and ch-unit clipping).
 */
export function InlineAutoWidthInput({
  value,
  displayValue,
  onChange,
  label,
  placeholder = "",
  inputClassName = "",
  containerClassName = "",
  onFocus,
  onBlur,
  ...rest
}: InlineAutoWidthInputProps) {
  const [isFocused, setIsFocused] = useState(false);
  const shownValue = !isFocused && displayValue !== undefined && value ? displayValue : value;
  const mirrorText = shownValue || placeholder || " ";

  return (
    <span className={`relative inline-block max-w-full align-baseline ${containerClassName}`}>
      <span
        aria-hidden="true"
        className={`pointer-events-none invisible block px-[1px] whitespace-pre ${inputClassName}`}
      >
        {mirrorText}
      </span>
      <input
        type="text"
        size={1}
        aria-label={label}
        value={shownValue}
        placeholder={placeholder}
        onFocus={(e) => {
          setIsFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setIsFocused(false);
          onBlur?.(e);
        }}
        onChange={(e) => onChange(e.target.value)}
        className={`harvard-inline-field absolute inset-0 h-full w-full min-w-0 px-0 py-0 ${inputClassName}`}
        {...rest}
      />
    </span>
  );
}

export interface InlineTextareaProps extends Omit<
  TextareaHTMLAttributes<HTMLTextAreaElement>,
  "onChange" | "value"
> {
  value: string;
  onChange: (value: string) => void;
  label: string;
  /** When true, prevents newline insertion on Enter so single-line headings wrap naturally without manual line breaks. */
  singleLineWrap?: boolean;
  textareaRef?: (el: HTMLTextAreaElement | null) => void;
}

/**
 * Auto-growing transparent multiline field with zero horizontal/vertical padding
 * so wrapping, line heights, and vertical metrics match exported PDF 1:1.
 */
export function InlineTextarea({
  value,
  onChange,
  label,
  className = "",
  rows = 1,
  singleLineWrap = false,
  textareaRef,
  onKeyDown,
  ...rest
}: InlineTextareaProps) {
  const internalRef = useRef<HTMLTextAreaElement | null>(null);

  useLayoutEffect(() => {
    const el = internalRef.current;
    if (!el) return;

    const resize = () => {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    };

    resize();

    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    observer?.observe(el);

    let cancelled = false;
    if (typeof document !== "undefined" && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelled) resize();
      });
    }

    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, [value]);

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (singleLineWrap && event.key === "Enter") {
      event.preventDefault();
    }
    onKeyDown?.(event);
  };

  return (
    <textarea
      ref={(el) => {
        internalRef.current = el;
        textareaRef?.(el);
      }}
      rows={rows}
      aria-label={label}
      value={value}
      onKeyDown={handleKeyDown}
      onChange={(e) => {
        const nextVal = singleLineWrap ? e.target.value.replace(/[\r\n]+/g, " ") : e.target.value;
        onChange(nextVal);
      }}
      className={`harvard-inline-field block w-full resize-none overflow-hidden px-0 py-0 ${className}`}
      {...rest}
    />
  );
}
