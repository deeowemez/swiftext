import type { PointerEvent } from "react";
import {
  AreaHighlight,
  MonitoredHighlightContainer,
  TextHighlight,
  useHighlightContainerContext,
  usePdfHighlighterContext,
} from "react-pdf-highlighter-extended";
import HighlightPopup from "./HighlightPopup";
import type { CommentedHighlight } from "../../lib/types";
import { HighlightLayerStore, useHighlightLayerState } from "../../lib/highlightLayerStore";

interface HighlightContainerProps {
  // Live editor state and handlers; see highlightLayerStore for why this isn't props.
  store: HighlightLayerStore;
}

const HighlightContainer = ({ store }: HighlightContainerProps) => {
  const { selectedId, erasing } = useHighlightLayerState(store);
  const actions = () => store.actions.current;
  const { highlight, viewportToScaled, screenshot, isScrolledTo, highlightBindings } =
    useHighlightContainerContext<CommentedHighlight>();
  const { toggleEditInProgress } = usePdfHighlighterContext();

  const style = {
    backgroundColor: highlight.color,
    outline: highlight.id === selectedId ? "2px solid #2c3e50" : undefined,
    cursor: erasing ? "pointer" : undefined,
  };

  const component =
    highlight.type === "text" ? (
      <TextHighlight
        isScrolledTo={isScrolledTo}
        highlight={highlight}
        onContextMenu={(event) => actions()?.onContextMenu(event, highlight)}
        style={style}
      />
    ) : (
      <div>
        <AreaHighlight
          isScrolledTo={isScrolledTo}
          highlight={highlight}
          onChange={(boundingRect) => {
            actions()?.editHighlight(highlight.id, {
              position: { boundingRect: viewportToScaled(boundingRect), rects: [] },
              content: { image: screenshot(boundingRect) },
            });
            toggleEditInProgress(false);
          }}
          bounds={highlightBindings.textLayer}
          onContextMenu={(event) => actions()?.onContextMenu(event, highlight)}
          onEditStart={() => toggleEditInProgress(true)}
          style={style}
        />
      </div>
    );

  // Only highlights with a comment show a popup on hover.
  const highlightTip = highlight.comment
    ? { position: highlight.position, content: <HighlightPopup highlight={highlight} /> }
    : undefined;

  // Select (or erase) on pointerdown, not click: in Safari, pdf.js moves its text layer
  // over the page as soon as the button goes down, so the click never reaches us.
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    if (erasing) event.preventDefault(); // don't start a text selection
    actions()?.onHighlightClick(highlight);
  };

  return (
    <MonitoredHighlightContainer highlightTip={highlightTip}>
      <div onPointerDown={onPointerDown}>{component}</div>
    </MonitoredHighlightContainer>
  );
};

export default HighlightContainer;
