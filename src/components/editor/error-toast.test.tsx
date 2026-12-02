import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ErrorToast } from "./error-toast";

describe("ErrorToast", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("auto-dismisses after 4 seconds by default", () => {
    const onDismiss = vi.fn();
    render(<ErrorToast toast={{ id: 1, message: "File JSON rusak." }} onDismiss={onDismiss} />);

    expect(screen.getByRole("alert")).toHaveTextContent("File JSON rusak.");

    act(() => {
      vi.advanceTimersByTime(3999);
    });
    expect(onDismiss).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("pauses auto-dismiss while hovered and resumes on mouse leave", () => {
    const onDismiss = vi.fn();
    render(<ErrorToast toast={{ id: 2, message: "Gagal unduh DOCX." }} onDismiss={onDismiss} />);

    const alert = screen.getByRole("alert");
    fireEvent.mouseEnter(alert);

    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(onDismiss).not.toHaveBeenCalled();

    fireEvent.mouseLeave(alert);
    act(() => {
      vi.advanceTimersByTime(4000);
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it("dismisses immediately on close button click or Escape key", () => {
    const onDismiss = vi.fn();
    render(<ErrorToast toast={{ id: 3, message: "Terjadi kesalahan." }} onDismiss={onDismiss} />);

    fireEvent.click(screen.getByRole("button", { name: /Tutup notifikasi error/i }));
    expect(onDismiss).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onDismiss).toHaveBeenCalledTimes(2);
  });

  it("renders success status tone with an inline action button that triggers callback and dismisses", () => {
    const onDismiss = vi.fn();
    const onUndo = vi.fn();
    render(
      <ErrorToast
        toast={{
          id: 4,
          tone: "success",
          message: "CV berhasil diterjemahkan ke English.",
          action: { label: "Urungkan", onClick: onUndo },
        }}
        onDismiss={onDismiss}
      />
    );

    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("CV berhasil diterjemahkan ke English.");

    fireEvent.click(screen.getByRole("button", { name: /^Urungkan$/i }));
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
