import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
import type { CommentedHighlight } from "./types";

export type SaveStatus = "idle" | "pending" | "saving" | "saved" | "error";

const DEBOUNCE_MS = 1000;

// Saves the highlights a second after the last change. It only runs once the file
// has loaded and the user has changed something (`dirty`), so the initial empty
// state can never overwrite saved highlights. The timer lives in a ref, so each
// change really cancels the previous one.
export const useAutosave = (
  fileId: string | undefined,
  highlights: CommentedHighlight[],
  dirty: boolean,
) => {
  const [status, setStatus] = useState<SaveStatus>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(highlights);
  const saving = useRef(false);
  const pendingAgain = useRef(false);
  const unsaved = useRef(false);
  latest.current = highlights;

  const save = useCallback(async () => {
    if (!fileId) return;
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (saving.current) {
      pendingAgain.current = true;
      return;
    }
    saving.current = true;
    setStatus("saving");
    const snapshot = latest.current;
    try {
      await api.saveHighlights(fileId, snapshot);
      unsaved.current = latest.current !== snapshot;
      setStatus(unsaved.current ? "pending" : "saved");
    } catch {
      unsaved.current = true;
      setStatus("error");
    } finally {
      saving.current = false;
      if (pendingAgain.current) {
        pendingAgain.current = false;
        save();
      }
    }
  }, [fileId]);

  useEffect(() => {
    if (!dirty) return;
    unsaved.current = true;
    setStatus("pending");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(save, DEBOUNCE_MS);
  }, [highlights, dirty, save]);

  // Warn before leaving the page with changes that aren't on the server yet.
  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (unsaved.current) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  // Leaving the editor inside the app (e.g. back to the files list): save right away.
  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current);
        if (fileId) api.saveHighlights(fileId, latest.current).catch(() => {});
      }
    },
    [fileId],
  );

  return { status, retry: save };
};
