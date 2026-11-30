import type { CommentedHighlight } from "./types";

export const HISTORY_LIMIT = 100;

export interface HistoryState {
  past: CommentedHighlight[][];
  present: CommentedHighlight[];
  future: CommentedHighlight[][];
  // True once the user has changed something since the last load. Autosave only runs
  // when this is set, so loading a file can never overwrite what's on the server.
  dirty: boolean;
}

export type HistoryAction =
  | { type: "load"; highlights: CommentedHighlight[] }
  | { type: "commit"; update: (prev: CommentedHighlight[]) => CommentedHighlight[] }
  | { type: "undo" }
  | { type: "redo" };

export const initialHistory: HistoryState = { past: [], present: [], future: [], dirty: false };

// Every change to the highlights goes through "commit", so add, edit, delete, delete
// all, rearrange and profile recolouring are all undoable. Updates are functions of
// the previous state, so nothing works on a stale copy.
export const historyReducer = (state: HistoryState, action: HistoryAction): HistoryState => {
  switch (action.type) {
    case "load":
      return { past: [], present: action.highlights, future: [], dirty: false };
    case "commit": {
      const next = action.update(state.present);
      if (next === state.present) return state;
      return {
        past: [...state.past, state.present].slice(-HISTORY_LIMIT),
        present: next,
        future: [],
        dirty: true,
      };
    }
    case "undo": {
      if (state.past.length === 0) return state;
      return {
        past: state.past.slice(0, -1),
        present: state.past[state.past.length - 1],
        future: [state.present, ...state.future],
        dirty: true,
      };
    }
    case "redo": {
      if (state.future.length === 0) return state;
      return {
        past: [...state.past, state.present],
        present: state.future[0],
        future: state.future.slice(1),
        dirty: true,
      };
    }
  }
};
