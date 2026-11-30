import { useCallback, useEffect, useRef, useState } from "react";
import ReactQuill from "react-quill-new";
import "react-quill-new/dist/quill.snow.css";
import { saveAs } from "file-saver";
import * as quillToWord from "quill-to-word";
import IcontipButton from "./IcontipButton";
import Toast, { ToastMessage } from "../Toast";
import { api, errorMessage } from "../../lib/api";
import { buildDelta, exportBaseName, toMarkdown, toWordDelta } from "../../lib/outline";
import type { SaveStatus } from "../../lib/useAutosave";
import type { CommentedHighlight, Profile } from "../../lib/types";
import wordIcon from "../../assets/images/word.svg";
import pdfIcon from "../../assets/images/pdf.svg";
import rearrangeIcon from "../../assets/images/rearrange.svg";
import indicatorIcon from "../../assets/images/indicator.svg";
import downloadIcon from "../../assets/images/download.svg";

interface ConfigBarProps {
  highlights: CommentedHighlight[];
  profiles: Profile[];
  filename: string | undefined;
  onOpenArrangement: () => void;
  saveStatus: SaveStatus;
  onRetrySave: () => void;
}

const SAVE_LABELS: Record<SaveStatus, string> = {
  idle: "",
  pending: "Unsaved changes",
  saving: "Saving…",
  saved: "All changes saved",
  error: "Save failed",
};

const buttonClass = "flex items-center justify-center rounded-xl p-1.5 hover:bg-[#FFE7D4]";

// The live outline on the right, and its exports.
const ConfigBar = ({
  highlights,
  profiles,
  filename,
  onOpenArrangement,
  saveStatus,
  onRetrySave,
}: ConfigBarProps) => {
  const quillRef = useRef<ReactQuill | null>(null);
  const [showColorIndicator, setShowColorIndicator] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const clearToast = useCallback(() => setToast(null), []);
  const baseName = exportBaseName(filename);

  useEffect(() => {
    quillRef.current?.getEditor().setContents(buildDelta(highlights, profiles, showColorIndicator));
  }, [highlights, profiles, showColorIndicator]);

  const makeWordBlob = async () =>
    (await quillToWord.generateWord(
      { ops: toWordDelta(buildDelta(highlights, profiles, false)) },
      { exportAs: "blob" },
    )) as Blob;

  const runExport = async (label: string, task: () => Promise<void>) => {
    if (highlights.length === 0) {
      setToast({ kind: "info", text: "Highlight something first: the outline is empty." });
      return;
    }
    setExporting(true);
    try {
      await task();
      setToast({ kind: "success", text: `${label} downloaded.` });
    } catch (err) {
      setToast({
        kind: "error",
        text: errorMessage(err, `${label} export failed. Please try again.`),
      });
    } finally {
      setExporting(false);
    }
  };

  const exportToWord = () =>
    runExport("Word file", async () => {
      saveAs(await makeWordBlob(), `${baseName}.docx`);
    });

  // Converted on the server in a temporary folder; nothing is added to your files.
  const exportToPdf = () =>
    runExport("PDF", async () => {
      const pdf = await api.exportPdf(await makeWordBlob(), baseName);
      saveAs(pdf, `${baseName}.pdf`);
    });

  const exportToMarkdown = () =>
    runExport("Markdown file", async () => {
      const md = toMarkdown(highlights, profiles);
      saveAs(new Blob([md], { type: "text/markdown;charset=utf-8" }), `${baseName}.md`);
    });

  const copyRichText = async () => {
    const editor = quillRef.current?.getEditor();
    if (!editor || highlights.length === 0) return;
    const html = editor.getSemanticHTML();
    const text = editor.getText();
    try {
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/html": new Blob([html], { type: "text/html" }),
            "text/plain": new Blob([text], { type: "text/plain" }),
          }),
        ]);
      } else {
        await navigator.clipboard.writeText(text);
      }
      setToast({ kind: "success", text: "Outline copied." });
    } catch {
      setToast({ kind: "error", text: "Couldn't copy to the clipboard." });
    }
  };

  return (
    <aside
      aria-label="Outline"
      className="relative flex min-h-screen w-full items-start font-sserif"
    >
      <div className="flex h-screen flex-1 flex-col gap-2 bg-[#F4F4F4] px-4 py-6 text-center lg:px-8">
        <div className="mb-1 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <IcontipButton
              className={`${buttonClass} ${showColorIndicator ? "bg-[#FFE7D4]" : ""}`}
              icon={indicatorIcon}
              iconSize="w-5"
              tooltipText="Show highlight colours"
              pressed={showColorIndicator}
              direction="bottom"
              onClick={() => setShowColorIndicator((v) => !v)}
            />
            <IcontipButton
              className={buttonClass}
              icon={rearrangeIcon}
              iconSize="w-[1rem]"
              tooltipText="Rearrange highlights"
              direction="bottom"
              onClick={onOpenArrangement}
            />
          </div>

          <span
            role="status"
            className={`text-xs ${saveStatus === "error" ? "text-red-600" : "text-gray-500"}`}
          >
            {SAVE_LABELS[saveStatus]}
            {saveStatus === "error" && (
              <button type="button" onClick={onRetrySave} className="ml-2 underline">
                Retry
              </button>
            )}
          </span>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={copyRichText}
              className="rounded-xl px-2 py-1 text-xs text-gray-600 hover:bg-[#FFE7D4]"
            >
              Copy
            </button>
            <IcontipButton
              className={buttonClass}
              icon={downloadIcon}
              iconSize="w-5"
              tooltipText="Save as Markdown"
              direction="bottom"
              disabled={exporting}
              onClick={exportToMarkdown}
            />
            <IcontipButton
              className={buttonClass}
              icon={pdfIcon}
              iconSize="w-5"
              tooltipText="Save as PDF"
              direction="bottom"
              disabled={exporting}
              onClick={exportToPdf}
            />
            <IcontipButton
              className={buttonClass}
              icon={wordIcon}
              iconSize="w-5"
              tooltipText="Save as Word"
              direction="bottom"
              disabled={exporting}
              onClick={exportToWord}
            />
          </div>
        </div>
        <div className="relative flex-1 overflow-y-auto rounded-ss-lg border bg-white p-6 text-left lg:p-10">
          {highlights.length === 0 && (
            <p className="pointer-events-none absolute inset-x-0 top-10 text-center text-sm text-gray-400">
              Highlight text in the document to build your outline.
            </p>
          )}
          <ReactQuill
            ref={quillRef}
            readOnly
            theme="snow"
            className="h-full"
            modules={{ toolbar: false }}
          />
        </div>
      </div>
      <Toast message={toast} onDone={clearToast} />
    </aside>
  );
};

export default ConfigBar;
