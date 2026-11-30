import highlightIcon from "../../assets/images/highlight-alt.svg";
import eraserIcon from "../../assets/images/eraser-alt.svg";
import redoIcon from "../../assets/images/redo.svg";
import undoIcon from "../../assets/images/undo.svg";
import IcontipButton from "./IcontipButton";

export type Tool = "highlightPen" | "eraser";

interface ToolbarProps {
  activeTool: Tool;
  onToolChange: (tool: Tool) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
}

const buttonClass = (active: boolean) =>
  `flex h-9 w-9 items-center justify-center rounded-xl ${active ? "bg-[#FFE7D4]" : "hover:bg-[#FFE7D4]"}`;

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
const mod = isMac ? "⌘" : "Ctrl+";

const Toolbar = ({ activeTool, onToolChange, canUndo, canRedo, onUndo, onRedo }: ToolbarProps) => (
  <div
    role="toolbar"
    aria-label="Editing tools"
    className="relative z-30 flex gap-6 rounded-3xl bg-[#F4F4F4] px-5 py-2 shadow-md"
  >
    <IcontipButton
      icon={highlightIcon}
      iconSize="w-5"
      tooltipText="Highlighter"
      pressed={activeTool === "highlightPen"}
      onClick={() => onToolChange("highlightPen")}
      className={buttonClass(activeTool === "highlightPen")}
    />
    <IcontipButton
      icon={eraserIcon}
      iconSize="w-5"
      tooltipText="Eraser: click a highlight to delete it"
      pressed={activeTool === "eraser"}
      onClick={() => onToolChange("eraser")}
      className={buttonClass(activeTool === "eraser")}
    />
    <IcontipButton
      icon={undoIcon}
      iconSize="w-5"
      tooltipText={`Undo (${mod}Z)`}
      disabled={!canUndo}
      onClick={onUndo}
      className={buttonClass(false)}
    />
    <IcontipButton
      icon={redoIcon}
      iconSize="w-5"
      tooltipText={`Redo (${isMac ? "⇧⌘Z" : "Ctrl+Y"})`}
      disabled={!canRedo}
      onClick={onRedo}
      className={buttonClass(false)}
    />
  </div>
);

export default Toolbar;
