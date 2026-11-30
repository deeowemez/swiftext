import { MouseEvent, useCallback, useEffect, useReducer, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import {
  GhostHighlight,
  PdfHighlighter,
  PdfHighlighterUtils,
  PdfLoader,
  Tip,
  ViewportHighlight,
} from "react-pdf-highlighter-extended";
import CommentForm from "../components/EditPage/CommentForm";
import ContextMenu, { ContextMenuProps } from "../components/EditPage/ContextMenu";
import HighlightContainer from "../components/EditPage/HighlightContainer";
import Toolbar, { Tool } from "../components/EditPage/Toolbar";
import ControlBar from "../components/EditPage/ControlBar";
import ConfigBar from "../components/EditPage/ConfigBar";
import ProfileEditor from "../components/EditPage/ProfileEditor";
import HighlightArrangementOverlay from "../components/EditPage/HighlightArrangementOverlay";
import Modal from "../components/Modal";
import { api, errorMessage } from "../lib/api";
import { PDF_WORKER_SRC } from "../lib/pdf";
import { historyReducer, initialHistory } from "../lib/highlightHistory";
import { insertInReadingOrder, sortByReadingOrder } from "../lib/outline";
import { useAutosave } from "../lib/useAutosave";
import { createHighlightLayerStore } from "../lib/highlightLayerStore";
import type { CommentedHighlight, Profile } from "../lib/types";
import warningIcon from "../assets/images/warning.svg";

const parseIdFromHash = () => document.location.hash.slice("#highlight-".length);
const resetHash = () => {
  document.location.hash = "";
};

const MIN_ZOOM = 0.3;
const MAX_ZOOM = 4;

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

const EditPage = () => {
  const { fileId } = useParams();
  const [url, setUrl] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filename, setFilename] = useState<string>();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [activeConfigID, setActiveConfigID] = useState("");
  const [history, dispatch] = useReducer(historyReducer, initialHistory);
  const highlights = history.present;
  const [activeTool, setActiveTool] = useState<Tool>("highlightPen");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuProps | null>(null);
  const [pdfScaleValue, setPdfScaleValue] = useState<number | undefined>(undefined);
  const [overlay, setOverlay] = useState<"arrange" | "profiles" | "reset" | null>(null);
  const highlighterUtilsRef = useRef<PdfHighlighterUtils>();
  const [layerStore] = useState(createHighlightLayerStore);

  const { status: saveStatus, retry: retrySave } = useAutosave(fileId, highlights, history.dirty);

  const activeProfile = profiles.find((p) => p.configID === activeConfigID) ?? profiles[0];

  // Load everything for the file before the editor becomes interactive.
  useEffect(() => {
    if (!fileId) return;
    let cancelled = false;
    let objectUrl: string | null = null;
    setUrl(null);
    setLoadError(null);

    (async () => {
      try {
        const [blob, saved, userProfiles, files] = await Promise.all([
          api.getFileContent(fileId),
          api.getHighlights(fileId),
          api.getProfiles(),
          api.listFiles(),
        ]);
        if (cancelled) return;
        dispatch({ type: "load", highlights: saved.highlights });
        setProfiles(userProfiles);
        setActiveConfigID(userProfiles[0]?.configID ?? "");
        setFilename(files.find((f) => String(f.id) === fileId)?.filename);
        // An object URL points at the downloaded blob instead of copying it into a
        // (much larger) data URL.
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      } catch (err) {
        if (!cancelled) setLoadError(errorMessage(err, "This file couldn't be opened."));
      }
    })();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [fileId]);

  // ---------- Changes to highlights (all undoable) ----------

  // Takes only the data fields: a PdfSelection also carries a function.
  const addHighlight = ({ type, position, content }: GhostHighlight) => {
    if (!activeProfile) return;
    const highlight: CommentedHighlight = {
      type,
      position,
      content,
      comment: "",
      id: crypto.randomUUID(),
      color: activeProfile.configColor,
      configID: activeProfile.configID,
      profileID: activeProfile.configID,
    };
    dispatch({ type: "commit", update: (prev) => insertInReadingOrder(prev, highlight) });
  };

  const deleteHighlight = useCallback((id: string) => {
    dispatch({ type: "commit", update: (prev) => prev.filter((h) => h.id !== id) });
    setSelectedId((current) => (current === id ? null : current));
  }, []);

  const editHighlight = useCallback((id: string, edit: Partial<CommentedHighlight>) => {
    dispatch({
      type: "commit",
      update: (prev) => prev.map((h) => (h.id === id ? { ...h, ...edit } : h)),
    });
  }, []);

  const undo = useCallback(() => dispatch({ type: "undo" }), []);
  const redo = useCallback(() => dispatch({ type: "redo" }), []);

  // Saving profiles recolours the highlights that use a changed colour. Highlights
  // whose profile was removed are kept (they show as plain text in the outline).
  const saveProfiles = async (next: Profile[]) => {
    let saved: Profile[];
    try {
      saved = await api.saveProfiles(next);
    } catch (err) {
      throw new Error(errorMessage(err, "Couldn't save your colours."));
    }
    const colours = new Map(saved.map((p) => [p.configID, p.configColor]));
    dispatch({
      type: "commit",
      update: (prev) => {
        let changed = false;
        const recoloured = prev.map((h) => {
          const colour = colours.get(h.configID);
          if (colour && colour !== h.color) {
            changed = true;
            return { ...h, color: colour };
          }
          return h;
        });
        return changed ? recoloured : prev;
      },
    });
    setProfiles(saved);
    if (!saved.some((p) => p.configID === activeConfigID)) {
      setActiveConfigID(saved[0]?.configID ?? "");
    }
  };

  // ---------- Viewer interactions ----------

  const zoom = (delta: number) => {
    const current = highlighterUtilsRef.current?.getViewer()?.currentScale ?? pdfScaleValue ?? 1;
    // Round to one decimal so repeated steps don't drift.
    const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round((current + delta) * 10) / 10));
    setPdfScaleValue(next);
  };

  const editComment = (highlight: ViewportHighlight<CommentedHighlight>) => {
    const utils = highlighterUtilsRef.current;
    if (!utils) return;
    const tip: Tip = {
      position: highlight.position,
      content: (
        <CommentForm
          initialValue={highlight.comment}
          onSubmit={(input) => {
            editHighlight(highlight.id, { comment: input });
            utils.setTip(null);
            utils.toggleEditInProgress(false);
          }}
        />
      ),
    };
    utils.setTip(tip);
    utils.toggleEditInProgress(true);
  };

  const handleHighlightClick = (highlight: ViewportHighlight<CommentedHighlight>) => {
    if (activeTool === "eraser") {
      deleteHighlight(highlight.id);
    } else {
      setSelectedId(highlight.id);
    }
  };

  const handleHighlightContextMenu = (
    event: MouseEvent<HTMLDivElement>,
    highlight: ViewportHighlight<CommentedHighlight>,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    setSelectedId(highlight.id);
    setContextMenu({
      menuType: "context-menu",
      xPos: event.clientX,
      yPos: event.clientY,
      deleteHighlight: () => deleteHighlight(highlight.id),
      editComment: () => editComment(highlight),
    });
  };

  const handleViewportContextMenu = (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest(".TextHighlight__part") || target.closest(".AreaHighlight__part")) return;
    if (activeTool !== "highlightPen") return;
    event.preventDefault();
    setContextMenu({
      menuType: "viewport-menu",
      xPos: event.clientX,
      yPos: event.clientY,
      profiles,
      selectedConfigID: activeProfile?.configID ?? "",
      onSelectProfile: (profile) => setActiveConfigID(profile.configID),
    });
  };

  // Close the context menu on any click elsewhere.
  useEffect(() => {
    if (!contextMenu) return;
    const close = () => setContextMenu(null);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [contextMenu]);

  // Scroll to a highlight when the URL hash names one. The listener is registered
  // once and reads the latest highlights through a ref.
  const highlightsRef = useRef(highlights);
  highlightsRef.current = highlights;
  useEffect(() => {
    const onHashChange = () => {
      const highlight = highlightsRef.current.find((h) => h.id === parseIdFromHash());
      if (highlight) highlighterUtilsRef.current?.scrollToHighlight(highlight);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  // Keyboard shortcuts: undo/redo, 1–9 to pick a colour, Delete for the selection,
  // Esc to clear it.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (overlay || isTyping(event.target)) return;
      const mod = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();
      if (mod && key === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if (mod && key === "y") {
        event.preventDefault();
        redo();
      } else if (!mod && /^[1-9]$/.test(event.key)) {
        const profile = profiles[Number(event.key) - 1];
        if (profile) setActiveConfigID(profile.configID);
      } else if ((event.key === "Delete" || event.key === "Backspace") && selectedId) {
        event.preventDefault();
        deleteHighlight(selectedId);
      } else if (event.key === "Escape") {
        setSelectedId(null);
        setContextMenu(null);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [overlay, profiles, selectedId, undo, redo, deleteHighlight]);

  // Highlight layers live in separate React roots that the library re-renders only
  // when highlights change, so they read editor state from this store instead.
  layerStore.actions.current = {
    editHighlight,
    onContextMenu: handleHighlightContextMenu,
    onHighlightClick: handleHighlightClick,
  };
  useEffect(() => {
    layerStore.setState({ selectedId, erasing: activeTool === "eraser" });
  }, [layerStore, selectedId, activeTool]);

  // ---------- Render ----------

  let viewer;
  if (loadError) {
    viewer = (
      <div role="alert" className="m-auto max-w-sm text-center font-sserif text-gray-600">
        <p className="mb-2 font-semibold">Couldn’t open this file</p>
        <p className="text-sm">{loadError}</p>
      </div>
    );
  } else if (!url) {
    viewer = <p className="m-auto font-sserif text-gray-500">Loading document…</p>;
  } else {
    viewer = (
      <PdfLoader
        document={url}
        workerSrc={PDF_WORKER_SRC}
        errorMessage={() => (
          <p role="alert" className="m-auto font-sserif text-gray-600">
            This PDF couldn’t be displayed.
          </p>
        )}
      >
        {(pdfDocument) => (
          <PdfHighlighter
            enableAreaSelection={(event) => event.altKey}
            pdfDocument={pdfDocument}
            onScrollAway={resetHash}
            utilsRef={(utils) => {
              highlighterUtilsRef.current = utils;
            }}
            pdfScaleValue={pdfScaleValue}
            textSelectionColor={
              activeTool === "highlightPen" ? activeProfile?.configColor : undefined
            }
            onSelection={
              activeTool === "highlightPen" && activeProfile
                ? (selection) => {
                    // Not makeGhostHighlight(): the library would draw a second, id-less
                    // copy until the next click, and removing it swallows that click.
                    addHighlight(selection);
                    window.getSelection()?.removeAllRanges();
                  }
                : undefined
            }
            highlights={highlights}
          >
            <HighlightContainer store={layerStore} />
          </PdfHighlighter>
        )}
      </PdfLoader>
    );
  }

  return (
    <div className="flex min-h-screen w-full">
      <ControlBar
        onOpenProfiles={() => setOverlay("profiles")}
        onZoomIn={() => zoom(0.1)}
        onZoomOut={() => zoom(-0.1)}
        onDeleteAll={() => setOverlay("reset")}
        canDeleteAll={highlights.length > 0}
      />
      <main
        className="relative flex min-h-screen w-full flex-1 overflow-hidden"
        onContextMenu={handleViewportContextMenu}
      >
        {viewer}
        <div className="absolute bottom-5 left-1/2 z-10 -translate-x-1/2">
          <Toolbar
            activeTool={activeTool}
            onToolChange={setActiveTool}
            canUndo={history.past.length > 0}
            canRedo={history.future.length > 0}
            onUndo={undo}
            onRedo={redo}
          />
        </div>
      </main>
      <div className="w-2/5 shrink-0">
        <ConfigBar
          highlights={highlights}
          profiles={profiles}
          filename={filename}
          onOpenArrangement={() => setOverlay("arrange")}
          saveStatus={saveStatus}
          onRetrySave={retrySave}
        />
      </div>

      {contextMenu && <ContextMenu {...contextMenu} />}

      {overlay === "arrange" && (
        <HighlightArrangementOverlay
          highlights={highlights}
          onReorder={(next) => dispatch({ type: "commit", update: () => next })}
          onSortByPosition={() => dispatch({ type: "commit", update: sortByReadingOrder })}
          onClose={() => setOverlay(null)}
        />
      )}

      {overlay === "profiles" && (
        <ProfileEditor
          profiles={profiles}
          highlights={highlights}
          onSave={saveProfiles}
          onClose={() => setOverlay(null)}
        />
      )}

      {overlay === "reset" && (
        <Modal title="Delete all highlights?" onClose={() => setOverlay(null)}>
          <div className="flex items-start gap-4">
            <img src={warningIcon} alt="" className="w-12" />
            <p className="text-sm text-gray-600">
              This deletes all {highlights.length} highlights in this file. You can undo it with
              Undo.
            </p>
          </div>
          <div className="mt-6 flex justify-end gap-3 text-sm">
            <button
              type="button"
              className="rounded-md bg-gray-300 px-6 py-2 text-gray-700 hover:bg-gray-400"
              onClick={() => setOverlay(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="rounded-md bg-red-500 px-6 py-2 text-white hover:bg-red-600"
              onClick={() => {
                dispatch({ type: "commit", update: (prev) => (prev.length ? [] : prev) });
                setSelectedId(null);
                setOverlay(null);
              }}
            >
              Delete all
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default EditPage;
