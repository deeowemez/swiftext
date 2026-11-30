import type { ViewportHighlight } from "react-pdf-highlighter-extended";
import "../../styles/HighlightPopup.css";
import type { CommentedHighlight } from "../../lib/types";

const HighlightPopup = ({ highlight }: { highlight: ViewportHighlight<CommentedHighlight> }) => (
  <div className="Highlight__popup">{highlight.comment}</div>
);

export default HighlightPopup;
