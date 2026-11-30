import { DragDropContext, Draggable, Droppable, DropResult } from "@hello-pangea/dnd";
import Modal from "../Modal";
import type { CommentedHighlight } from "../../lib/types";
import arrangeIcon from "../../assets/images/line-double.svg";

interface HighlightArrangementOverlayProps {
  highlights: CommentedHighlight[];
  onReorder: (highlights: CommentedHighlight[]) => void;
  onSortByPosition: () => void;
  onClose: () => void;
}

const HighlightArrangementOverlay = ({
  highlights,
  onReorder,
  onSortByPosition,
  onClose,
}: HighlightArrangementOverlayProps) => {
  const onDragEnd = ({ destination, source }: DropResult) => {
    if (!destination || destination.index === source.index) return;
    const next = Array.from(highlights);
    const [moved] = next.splice(source.index, 1);
    next.splice(destination.index, 0, moved);
    onReorder(next);
  };

  return (
    <Modal title="Rearrange highlights" onClose={onClose} maxWidth="max-w-3xl">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-[13px] text-gray-500">
          Drag to change the order of the outline. New highlights follow their position in the
          document.
        </p>
        <button
          type="button"
          onClick={onSortByPosition}
          className="shrink-0 rounded-md bg-[#E1E1E1] px-3 py-1 text-sm text-[#383838] hover:bg-[#d4d4d4]"
        >
          Sort by position
        </button>
      </div>
      {highlights.length === 0 ? (
        <p className="py-6 text-center text-sm text-gray-500">No highlights yet.</p>
      ) : (
        <DragDropContext onDragEnd={onDragEnd}>
          <Droppable droppableId="highlights-list">
            {(provided) => (
              <ul {...provided.droppableProps} ref={provided.innerRef}>
                {highlights.map((highlight, index) => (
                  <Draggable key={highlight.id} draggableId={highlight.id} index={index}>
                    {(dragProvided) => (
                      <li
                        {...dragProvided.draggableProps}
                        {...dragProvided.dragHandleProps}
                        ref={dragProvided.innerRef}
                        className="mb-1 rounded bg-white text-left text-black"
                      >
                        <div className="flex h-12 items-center overflow-hidden">
                          <img src={arrangeIcon} alt="" className="mx-2 w-3" />
                          <span
                            aria-hidden="true"
                            className="mr-1 text-[25px]"
                            style={{ color: highlight.color }}
                          >
                            ❚
                          </span>
                          {highlight.type === "area" && highlight.content.image ? (
                            <img
                              src={highlight.content.image}
                              alt={`Area highlight on page ${highlight.position.boundingRect.pageNumber}`}
                              className="h-10 max-w-[60%] object-contain"
                            />
                          ) : (
                            <span className="truncate">{highlight.content.text}</span>
                          )}
                          <span className="ml-auto pr-3 text-xs text-gray-400">
                            p.{highlight.position.boundingRect.pageNumber}
                          </span>
                        </div>
                      </li>
                    )}
                  </Draggable>
                ))}
                {provided.placeholder}
              </ul>
            )}
          </Droppable>
        </DragDropContext>
      )}
    </Modal>
  );
};

export default HighlightArrangementOverlay;
