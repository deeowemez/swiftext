import { useSyncExternalStore } from "react";
import type { MouseEvent } from "react";
import type { ViewportHighlight } from "react-pdf-highlighter-extended";
import type { CommentedHighlight } from "./types";

// react-pdf-highlighter-extended renders each page's highlights in its own React root
// and re-renders them only when the highlight list changes. Props passed to the
// highlight container therefore go stale (the eraser, the selection outline, and
// handlers that close over editor state). This store is how the editor reaches those
// roots: the components subscribe to `state`, and `actions` is always the latest.

export interface HighlightLayerState {
  selectedId: string | null;
  erasing: boolean;
}

export interface HighlightLayerActions {
  editHighlight: (id: string, edit: Partial<CommentedHighlight>) => void;
  onContextMenu: (
    event: MouseEvent<HTMLDivElement>,
    highlight: ViewportHighlight<CommentedHighlight>,
  ) => void;
  onHighlightClick: (highlight: ViewportHighlight<CommentedHighlight>) => void;
}

export interface HighlightLayerStore {
  getState: () => HighlightLayerState;
  setState: (next: HighlightLayerState) => void;
  subscribe: (listener: () => void) => () => void;
  actions: { current: HighlightLayerActions | null };
}

export const createHighlightLayerStore = (): HighlightLayerStore => {
  let state: HighlightLayerState = { selectedId: null, erasing: false };
  const listeners = new Set<() => void>();
  return {
    getState: () => state,
    setState: (next) => {
      if (next.selectedId === state.selectedId && next.erasing === state.erasing) return;
      state = next;
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    actions: { current: null },
  };
};

export const useHighlightLayerState = (store: HighlightLayerStore) =>
  useSyncExternalStore(store.subscribe, store.getState);
