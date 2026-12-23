"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { StoreError } from "@/lib/data";
import { Button } from "./index";

/* ---------- Short messages at the bottom of the screen ---------- */

interface ToastMessage {
  id: number;
  text: string;
  tone: "info" | "error";
}
let current: ToastMessage | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let nextId = 0;
const listeners = new Set<() => void>();

function show(message: ToastMessage | null) {
  current = message;
  listeners.forEach((fn) => fn());
}

export function toast(text: string, tone: ToastMessage["tone"] = "info") {
  clearTimeout(timer);
  show({ id: ++nextId, text, tone });
  timer = setTimeout(() => show(null), tone === "error" ? 7000 : 3000);
}

export function ToastArea() {
  const message = useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => current,
    () => null,
  );
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-[60] flex justify-center px-4"
    >
      {message && (
        <p
          key={message.id}
          className={`max-w-md rounded-lg px-4 py-3 text-on-brand shadow-lg ${message.tone === "error" ? "bg-danger" : "bg-ink"}`}
        >
          {message.text}
        </p>
      )}
    </div>
  );
}

/** Words for a failed save that a person can act on. */
export function errorText(error: unknown): string {
  if (error instanceof StoreError) return error.message;
  const name = error instanceof Error ? `${error.name} ${error.message}` : "";
  if (/quota/i.test(name)) return "This device is out of storage space. Remove some images and try again.";
  console.error(error);
  return "That couldn't be saved. Please try again.";
}

/** Runs a save and shows any problem. Returns true if it worked. */
export async function attempt(action: () => Promise<unknown>, done?: string): Promise<boolean> {
  try {
    await action();
    if (done) toast(done);
    return true;
  } catch (error) {
    toast(errorText(error), "error");
    return false;
  }
}

/* ---------- "Are you sure?" ---------- */

interface Question {
  title: string;
  body?: ReactNode;
  action: string;
}
type Ask = (question: Question) => Promise<boolean>;
const ConfirmContext = createContext<Ask>(async () => false);
export const useConfirm = () => useContext(ConfirmContext);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [question, setQuestion] = useState<Question | null>(null);
  const answer = useRef<(yes: boolean) => void>(() => {});
  const dialog = useRef<HTMLDialogElement>(null);

  const ask = useCallback<Ask>((q) => {
    setQuestion(q);
    return new Promise((resolve) => {
      answer.current = resolve;
    });
  }, []);
  const close = (yes: boolean) => {
    answer.current(yes);
    setQuestion(null);
  };
  useEffect(() => {
    if (question) dialog.current?.showModal();
  }, [question]);

  return (
    <ConfirmContext.Provider value={ask}>
      {children}
      {question && (
        <dialog
          ref={dialog}
          onCancel={(e) => {
            e.preventDefault();
            close(false);
          }}
          aria-labelledby="confirm-title"
          className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-xl bg-surface p-5 text-ink backdrop:bg-black/50"
        >
          <h2 id="confirm-title" className="text-lg font-semibold">
            {question.title}
          </h2>
          {question.body && <div className="mt-2 text-muted">{question.body}</div>}
          <div className="mt-5 flex justify-end gap-2">
            <Button tone="secondary" onClick={() => close(false)}>
              Cancel
            </Button>
            <Button tone="danger" onClick={() => close(true)}>
              {question.action}
            </Button>
          </div>
        </dialog>
      )}
    </ConfirmContext.Provider>
  );
}
